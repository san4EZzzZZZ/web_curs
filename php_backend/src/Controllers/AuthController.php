<?php
declare(strict_types=1);

namespace Ticklt\Controllers;

use PDO;
use Ticklt\Auth;
use Ticklt\Config;
use Ticklt\Crypto;
use Ticklt\Http;
use Ticklt\Util;

final class AuthController
{
    public static function register(array $params = []): void
    {
        $db = $GLOBALS['ticklt_db'];
        $config = $GLOBALS['ticklt_config'];
        $body = Http::readJsonBody();

        $email = strtolower(trim((string)($body['email'] ?? '')));
        $fullName = trim((string)($body['full_name'] ?? ''));
        $password = (string)($body['password'] ?? '');
        $marketing = (bool)($body['marketing_consent'] ?? false);

        if ($email === '' || $fullName === '' || strlen($password) < 8) {
            Http::error(422, 'Invalid payload');
        }

        $stmt = $db->prepare('SELECT id FROM users WHERE email = :email');
        $stmt->execute([':email' => $email]);
        if ($stmt->fetch()) {
            Http::error(409, 'User with this email already exists');
        }

        $hash = Crypto::hashPassword($password);
        $stmt = $db->prepare('INSERT INTO users(email, full_name, marketing_consent, hashed_password) VALUES(:email,:full_name,:mc,:hp)');
        $stmt->execute([
            ':email' => $email,
            ':full_name' => $fullName,
            ':mc' => $marketing ? 1 : 0,
            ':hp' => $hash,
        ]);
        $userId = (int)$db->lastInsertId();

        // Default department.
        $stmt = $db->prepare('INSERT INTO departments(user_id, name, is_default) VALUES(:uid, :name, 1)');
        $stmt->execute([':uid' => $userId, ':name' => 'Без отдела']);
        $depId = (int)$db->lastInsertId();

        // Ensure owner employee exists and membership.
        $employeeId = self::ensureEmployee($db, $email, $fullName);
        $stmt = $db->prepare('INSERT OR IGNORE INTO employee_departments(user_id, employee_id, department_id, role) VALUES(:uid,:eid,:did,:role)');
        $stmt->execute([':uid' => $userId, ':eid' => $employeeId, ':did' => $depId, ':role' => 'owner']);

        self::issueToken($db, $config, $userId, 201);
    }

    public static function login(array $params = []): void
    {
        $db = $GLOBALS['ticklt_db'];
        $config = $GLOBALS['ticklt_config'];
        $body = Http::readJsonBody();

        $email = strtolower(trim((string)($body['email'] ?? '')));
        $password = (string)($body['password'] ?? '');
        if ($email === '' || strlen($password) < 8) {
            Http::error(422, 'Invalid payload');
        }

        $stmt = $db->prepare('SELECT id, hashed_password FROM users WHERE email = :email');
        $stmt->execute([':email' => $email]);
        $row = $stmt->fetch();
        if (!is_array($row) || !Crypto::verifyPassword($password, (string)$row['hashed_password'])) {
            Http::error(401, 'Invalid email or password');
        }
        self::issueToken($db, $config, (int)$row['id'], 200);
    }

    public static function checkEmail(array $params = []): void
    {
        $db = $GLOBALS['ticklt_db'];
        $body = Http::readJsonBody();
        $email = strtolower(trim((string)($body['email'] ?? '')));
        if ($email === '') {
            Http::error(422, 'Invalid payload');
        }
        $stmt = $db->prepare('SELECT id FROM users WHERE email = :email');
        $stmt->execute([':email' => $email]);
        Http::json(['exists' => (bool)$stmt->fetch()]);
    }

    public static function forgotPassword(array $params = []): void
    {
        $db = $GLOBALS['ticklt_db'];
        $config = $GLOBALS['ticklt_config'];
        $body = Http::readJsonBody();
        $email = strtolower(trim((string)($body['email'] ?? '')));
        if ($email === '') {
            Http::error(422, 'Invalid payload');
        }

        // Avoid account enumeration (same response always).
        $generic = ['detail' => 'Если такой аккаунт существует, вам будет отправлена ссылка на восстановление пароля.'];

        $stmt = $db->prepare('SELECT id FROM users WHERE email = :email');
        $stmt->execute([':email' => $email]);
        $row = $stmt->fetch();
        if (!is_array($row)) {
            Http::json($generic);
        }
        $userId = (int)$row['id'];

        // Invalidate previous.
        $db->prepare("UPDATE password_reset_tokens SET is_active = 0 WHERE user_id = :uid AND is_active = 1 AND used_at IS NULL")
            ->execute([':uid' => $userId]);

        $raw = bin2hex(random_bytes(32));
        $hash = Crypto::hashResetToken($raw, $config->resetTokenSecret);
        $expires = gmdate('Y-m-d H:i:s', time() + (12 * 3600));
        $stmt = $db->prepare("INSERT INTO password_reset_tokens(user_id, token_hash, expires_at, is_active) VALUES(:uid,:th,:exp,1)");
        $stmt->execute([':uid' => $userId, ':th' => $hash, ':exp' => $expires]);

        // Email sending is intentionally not implemented here (dev-mode backend).
        Http::json($generic);
    }

    public static function resetPassword(array $params = []): void
    {
        $db = $GLOBALS['ticklt_db'];
        $config = $GLOBALS['ticklt_config'];
        $body = Http::readJsonBody();
        $token = trim((string)($body['token'] ?? ''));
        $password = (string)($body['password'] ?? '');
        if ($token === '' || strlen($password) < 8) {
            Http::error(422, 'Invalid payload');
        }
        $hash = Crypto::hashResetToken($token, $config->resetTokenSecret);
        $stmt = $db->prepare("SELECT id, user_id, expires_at, is_active, used_at FROM password_reset_tokens WHERE token_hash = :th");
        $stmt->execute([':th' => $hash]);
        $row = $stmt->fetch();
        if (!is_array($row) || (int)$row['is_active'] !== 1 || $row['used_at'] !== null || strtotime((string)$row['expires_at']) < time()) {
            Http::error(400, 'Ссылка для восстановления недействительна или истекла');
        }
        $userId = (int)$row['user_id'];
        $newHash = Crypto::hashPassword($password);
        $db->prepare("UPDATE users SET hashed_password = :hp WHERE id = :id")->execute([':hp' => $newHash, ':id' => $userId]);
        $now = Util::nowSql($db);
        $db->prepare("UPDATE password_reset_tokens SET used_at = $now, is_active = 0 WHERE id = :id")->execute([':id' => (int)$row['id']]);
        Http::json(['detail' => 'Пароль успешно обновлен']);
    }

    public static function me(array $params = []): void
    {
        $user = $GLOBALS['ticklt_user'];
        Http::json($user);
    }

    public static function updateMe(array $params = []): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $body = Http::readJsonBody();
        $fullName = trim((string)($body['full_name'] ?? ''));
        if ($fullName === '' || mb_strlen($fullName) < 2) {
            Http::error(422, 'Invalid payload');
        }
        $db->prepare("UPDATE users SET full_name = :fn WHERE id = :id")->execute([':fn' => $fullName, ':id' => (int)$user['id']]);
        $db->prepare("UPDATE employees SET full_name = :fn WHERE email = :email")->execute([':fn' => $fullName, ':email' => $user['email']]);
        $stmt = $db->prepare("SELECT id,email,full_name,marketing_consent FROM users WHERE id = :id");
        $stmt->execute([':id' => (int)$user['id']]);
        $row = $stmt->fetch();
        Http::json([
            'id' => (int)$row['id'],
            'email' => (string)$row['email'],
            'full_name' => (string)$row['full_name'],
            'marketing_consent' => ((int)$row['marketing_consent']) === 1,
        ]);
    }

    public static function resolveInvite(array $params = []): void
    {
        $db = $GLOBALS['ticklt_db'];
        $config = $GLOBALS['ticklt_config'];
        $token = trim((string)($_GET['token'] ?? ''));
        if ($token === '') {
            Http::error(422, 'Invalid payload');
        }
        $hash = Crypto::hashInviteToken($token, $config->resetTokenSecret);
        $stmt = $db->prepare("SELECT email, full_name, expires_at, is_active, used_at FROM invite_tokens WHERE token_hash = :th");
        $stmt->execute([':th' => $hash]);
        $row = $stmt->fetch();
        if (!is_array($row) || (int)$row['is_active'] !== 1 || $row['used_at'] !== null || strtotime((string)$row['expires_at']) < time()) {
            Http::error(400, 'Приглашение недействительно или истекло');
        }
        Http::json(['email' => (string)$row['email'], 'full_name' => (string)($row['full_name'] ?? '')]);
    }

    public static function registerFromInvite(array $params = []): void
    {
        $db = $GLOBALS['ticklt_db'];
        $config = $GLOBALS['ticklt_config'];
        $body = Http::readJsonBody();
        $token = trim((string)($body['token'] ?? ''));
        $password = (string)($body['password'] ?? '');
        $marketing = (bool)($body['marketing_consent'] ?? false);
        if ($token === '' || strlen($password) < 8) {
            Http::error(422, 'Invalid payload');
        }

        $hash = Crypto::hashInviteToken($token, $config->resetTokenSecret);
        $stmt = $db->prepare("SELECT id, inviter_user_id, email, full_name, expires_at, is_active, used_at FROM invite_tokens WHERE token_hash = :th");
        $stmt->execute([':th' => $hash]);
        $invite = $stmt->fetch();
        if (!is_array($invite) || (int)$invite['is_active'] !== 1 || $invite['used_at'] !== null || strtotime((string)$invite['expires_at']) < time()) {
            Http::error(400, 'Приглашение недействительно или истекло');
        }

        $email = (string)$invite['email'];
        $stmt = $db->prepare('SELECT id FROM users WHERE email = :email');
        $stmt->execute([':email' => $email]);
        if ($stmt->fetch()) {
            Http::error(409, 'Пользователь с таким email уже существует');
        }

        $fullName = trim((string)($invite['full_name'] ?? ''));
        $stmt = $db->prepare('INSERT INTO users(email, full_name, marketing_consent, hashed_password) VALUES(:email,:full_name,:mc,:hp)');
        $stmt->execute([
            ':email' => $email,
            ':full_name' => $fullName,
            ':mc' => $marketing ? 1 : 0,
            ':hp' => Crypto::hashPassword($password),
        ]);
        $userId = (int)$db->lastInsertId();

        $now = Util::nowSql($db);
        $db->prepare("UPDATE invite_tokens SET used_at = $now, is_active = 0 WHERE id = :id")->execute([':id' => (int)$invite['id']]);

        $db->prepare('INSERT INTO departments(user_id, name, is_default) VALUES(:uid, :name, 1)')
            ->execute([':uid' => $userId, ':name' => 'Без отдела']);
        $depId = (int)$db->lastInsertId();

        $employeeId = self::ensureEmployee($db, strtolower($email), $fullName);
        $db->prepare('INSERT OR IGNORE INTO employee_departments(user_id, employee_id, department_id, role) VALUES(:uid,:eid,:did,:role)')
            ->execute([':uid' => $userId, ':eid' => $employeeId, ':did' => $depId, ':role' => 'owner']);

        self::issueToken($db, $config, $userId, 201);
    }

    private static function ensureEmployee(PDO $db, string $email, string $fullName): int
    {
        $stmt = $db->prepare('SELECT id FROM employees WHERE email = :email');
        $stmt->execute([':email' => $email]);
        $row = $stmt->fetch();
        if (is_array($row)) {
            return (int)$row['id'];
        }
        $stmt = $db->prepare('INSERT INTO employees(email, full_name) VALUES(:email,:full_name)');
        $stmt->execute([':email' => $email, ':full_name' => $fullName]);
        return (int)$db->lastInsertId();
    }

    private static function issueToken(PDO $db, Config $config, int $userId, int $status): void
    {
        $stmt = $db->prepare('SELECT id,email,full_name,marketing_consent FROM users WHERE id = :id');
        $stmt->execute([':id' => $userId]);
        $row = $stmt->fetch();
        if (!is_array($row)) {
            Http::error(500, 'Internal server error');
        }
        $auth = new Auth($db, $config);
        $token = $auth->createAccessToken($userId, 60);
        Http::json([
            'access_token' => $token,
            'token_type' => 'bearer',
            'user' => [
                'id' => (int)$row['id'],
                'email' => (string)$row['email'],
                'full_name' => (string)$row['full_name'],
                'marketing_consent' => ((int)$row['marketing_consent']) === 1,
            ],
        ], $status);
    }
}
