<?php
declare(strict_types=1);

namespace Ticklt\Controllers;

use Ticklt\Http;

final class DepartmentsController
{
    public static function list(array $params = []): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $stmt = $db->prepare("SELECT id, name, is_default FROM departments WHERE user_id = :uid ORDER BY is_default DESC, id ASC");
        $stmt->execute([':uid' => (int)$user['id']]);
        $items = [];
        while ($row = $stmt->fetch()) {
            $items[] = [
                'id' => (int)$row['id'],
                'name' => (string)$row['name'],
                'is_default' => ((int)$row['is_default']) === 1,
            ];
        }
        Http::json($items);
    }

    public static function create(array $params = []): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $body = Http::readJsonBody();
        $name = trim((string)($body['name'] ?? ''));
        if ($name === '') {
            Http::error(422, 'Invalid payload');
        }
        $stmt = $db->prepare("INSERT INTO departments(user_id, name, is_default) VALUES(:uid, :name, 0)");
        $stmt->execute([':uid' => (int)$user['id'], ':name' => $name]);
        $id = (int)$db->lastInsertId();
        Http::json(['id' => $id, 'name' => $name, 'is_default' => false], 201);
    }
}

