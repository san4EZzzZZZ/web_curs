<?php
declare(strict_types=1);

namespace Ticklt\Controllers;

use Ticklt\Crypto;
use Ticklt\Http;

final class EmployeesController
{
    public static function list(array $params = []): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];

        $stmt = $db->prepare("
            SELECT e.id AS employee_id, e.full_name, e.email,
                   d.id AS department_id, d.name AS department_name,
                   ed.role AS role
            FROM employee_departments ed
            JOIN employees e ON e.id = ed.employee_id
            JOIN departments d ON d.id = ed.department_id
            WHERE ed.user_id = :uid
            ORDER BY e.id ASC
        ");
        $stmt->execute([':uid' => (int)$user['id']]);

        $items = [];
        while ($row = $stmt->fetch()) {
            $items[] = [
                'id' => (int)$row['employee_id'],
                'full_name' => (string)$row['full_name'],
                'email' => (string)$row['email'],
                'department_id' => (int)$row['department_id'],
                'department_name' => (string)$row['department_name'],
                'role' => (string)($row['role'] ?: 'member'),
                'is_online' => false,
                'last_seen_at' => null,
                'invitation_sent' => false,
            ];
        }
        Http::json($items);
    }

    public static function create(array $params = []): void
    {
        $db = $GLOBALS['ticklt_db'];
        $config = $GLOBALS['ticklt_config'];
        $user = $GLOBALS['ticklt_user'];
        $body = Http::readJsonBody();

        $fullName = trim((string)($body['full_name'] ?? ''));
        $email = strtolower(trim((string)($body['email'] ?? '')));
        if ($fullName === '' || $email === '') {
            Http::error(422, 'Invalid payload');
        }

        // Ensure default department exists.
        $stmt = $db->prepare("SELECT id, name FROM departments WHERE user_id = :uid AND is_default = 1 ORDER BY id ASC LIMIT 1");
        $stmt->execute([':uid' => (int)$user['id']]);
        $dep = $stmt->fetch();
        if (!is_array($dep)) {
            $db->prepare("INSERT INTO departments(user_id, name, is_default) VALUES(:uid, 'Без отдела', 1)")->execute([':uid' => (int)$user['id']]);
            $dep = ['id' => (int)$db->lastInsertId(), 'name' => 'Без отдела'];
        }

        // Upsert employee.
        $stmt = $db->prepare("SELECT id FROM employees WHERE email = :email");
        $stmt->execute([':email' => $email]);
        $row = $stmt->fetch();
        if (is_array($row)) {
            $employeeId = (int)$row['id'];
            $db->prepare("UPDATE employees SET full_name = :fn WHERE id = :id")->execute([':fn' => $fullName, ':id' => $employeeId]);
        } else {
            $db->prepare("INSERT INTO employees(email, full_name) VALUES(:email,:fn)")->execute([':email' => $email, ':fn' => $fullName]);
            $employeeId = (int)$db->lastInsertId();
        }

        // Membership.
        $db->prepare("INSERT OR IGNORE INTO employee_departments(user_id, employee_id, department_id, role) VALUES(:uid,:eid,:did,'member')")
            ->execute([':uid' => (int)$user['id'], ':eid' => $employeeId, ':did' => (int)$dep['id']]);

        // If user doesn't exist, create invite (no email send).
        $stmt = $db->prepare("SELECT id FROM users WHERE email = :email");
        $stmt->execute([':email' => $email]);
        $invitationSent = false;
        if (!$stmt->fetch()) {
            $db->prepare("UPDATE invite_tokens SET is_active = 0 WHERE email = :email AND is_active = 1 AND used_at IS NULL")
                ->execute([':email' => $email]);
            $raw = bin2hex(random_bytes(32));
            $hash = Crypto::hashInviteToken($raw, $config->resetTokenSecret);
            $expires = gmdate('Y-m-d H:i:s', time() + (12 * 3600));
            $db->prepare("INSERT INTO invite_tokens(inviter_user_id, email, full_name, token_hash, expires_at, is_active) VALUES(:iid,:email,:fn,:th,:exp,1)")
                ->execute([':iid' => (int)$user['id'], ':email' => $email, ':fn' => $fullName, ':th' => $hash, ':exp' => $expires]);
            $invitationSent = true;
        }

        Http::json([
            'id' => $employeeId,
            'full_name' => $fullName,
            'email' => $email,
            'department_id' => (int)$dep['id'],
            'department_name' => (string)$dep['name'],
            'role' => 'member',
            'is_online' => false,
            'last_seen_at' => null,
            'invitation_sent' => $invitationSent,
        ], 201);
    }

    public static function update(array $params): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $employeeId = (int)($params['employee_id'] ?? 0);
        $body = Http::readJsonBody();
        $fullName = trim((string)($body['full_name'] ?? ''));
        if ($employeeId <= 0 || $fullName === '') {
            Http::error(422, 'Invalid payload');
        }

        // Ensure employee belongs to user.
        $stmt = $db->prepare("SELECT e.id, e.email FROM employee_departments ed JOIN employees e ON e.id = ed.employee_id WHERE ed.user_id = :uid AND e.id = :eid");
        $stmt->execute([':uid' => (int)$user['id'], ':eid' => $employeeId]);
        $row = $stmt->fetch();
        if (!is_array($row)) {
            Http::error(404, 'Employee not found');
        }

        $db->prepare("UPDATE employees SET full_name = :fn WHERE id = :id")->execute([':fn' => $fullName, ':id' => $employeeId]);

        // Return current membership info.
        $stmt = $db->prepare("
            SELECT e.id AS employee_id, e.full_name, e.email,
                   d.id AS department_id, d.name AS department_name,
                   ed.role AS role
            FROM employee_departments ed
            JOIN employees e ON e.id = ed.employee_id
            JOIN departments d ON d.id = ed.department_id
            WHERE ed.user_id = :uid AND e.id = :eid
            LIMIT 1
        ");
        $stmt->execute([':uid' => (int)$user['id'], ':eid' => $employeeId]);
        $m = $stmt->fetch();
        if (!is_array($m)) {
            Http::error(404, 'Employee not found');
        }
        Http::json([
            'id' => (int)$m['employee_id'],
            'full_name' => (string)$m['full_name'],
            'email' => (string)$m['email'],
            'department_id' => (int)$m['department_id'],
            'department_name' => (string)$m['department_name'],
            'role' => (string)($m['role'] ?: 'member'),
            'is_online' => false,
            'last_seen_at' => null,
            'invitation_sent' => false,
        ]);
    }

    public static function updateMembership(array $params): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $employeeId = (int)($params['employee_id'] ?? 0);
        $body = Http::readJsonBody();
        $departmentId = isset($body['department_id']) ? (int)$body['department_id'] : null;
        $role = isset($body['role']) ? trim((string)$body['role']) : null;

        if ($employeeId <= 0) {
            Http::error(422, 'Invalid payload');
        }

        // Ensure membership exists.
        $stmt = $db->prepare("SELECT id FROM employee_departments WHERE user_id = :uid AND employee_id = :eid");
        $stmt->execute([':uid' => (int)$user['id'], ':eid' => $employeeId]);
        $row = $stmt->fetch();
        if (!is_array($row)) {
            Http::error(404, 'Employee not found');
        }

        if ($departmentId !== null) {
            $stmt = $db->prepare("SELECT id FROM departments WHERE user_id = :uid AND id = :did");
            $stmt->execute([':uid' => (int)$user['id'], ':did' => $departmentId]);
            if (!$stmt->fetch()) {
                Http::error(404, 'Department not found');
            }
            $db->prepare("UPDATE employee_departments SET department_id = :did WHERE user_id = :uid AND employee_id = :eid")
                ->execute([':did' => $departmentId, ':uid' => (int)$user['id'], ':eid' => $employeeId]);
        }
        if ($role !== null && $role !== '') {
            $db->prepare("UPDATE employee_departments SET role = :role WHERE user_id = :uid AND employee_id = :eid")
                ->execute([':role' => $role, ':uid' => (int)$user['id'], ':eid' => $employeeId]);
        }
        Http::noContent();
    }

    public static function delete(array $params): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $employeeId = (int)($params['employee_id'] ?? 0);
        if ($employeeId <= 0) {
            Http::error(422, 'Invalid payload');
        }
        $db->prepare("DELETE FROM employee_departments WHERE user_id = :uid AND employee_id = :eid")
            ->execute([':uid' => (int)$user['id'], ':eid' => $employeeId]);
        Http::noContent();
    }
}

