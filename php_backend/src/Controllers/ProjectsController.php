<?php
declare(strict_types=1);

namespace Ticklt\Controllers;

use Ticklt\Http;
use Ticklt\Util;

final class ProjectsController
{
    public static function list(array $params = []): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $stmt = $db->prepare("SELECT id, name, is_favorite, parent_id, created_at, user_id FROM projects WHERE user_id = :uid ORDER BY id DESC");
        $stmt->execute([':uid' => (int)$user['id']]);
        $items = [];
        while ($row = $stmt->fetch()) {
            $items[] = [
                'id' => (int)$row['id'],
                'name' => (string)$row['name'],
                'is_favorite' => ((int)$row['is_favorite']) === 1,
                'parent_id' => $row['parent_id'] !== null ? (int)$row['parent_id'] : null,
                'created_at' => Util::sqliteToIso((string)$row['created_at']) ?? Util::nowUtcIso(),
                'user_id' => (int)$row['user_id'],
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
        $isFavorite = (bool)($body['is_favorite'] ?? false);
        $parentId = isset($body['parent_id']) ? (int)$body['parent_id'] : null;
        if ($name === '') {
            Http::error(422, 'Invalid payload');
        }
        if ($parentId !== null && $parentId > 0) {
            $stmt = $db->prepare("SELECT id FROM projects WHERE user_id = :uid AND id = :pid");
            $stmt->execute([':uid' => (int)$user['id'], ':pid' => $parentId]);
            if (!$stmt->fetch()) {
                Http::error(404, 'Parent project not found');
            }
        } else {
            $parentId = null;
        }
        $stmt = $db->prepare("INSERT INTO projects(user_id, name, is_favorite, parent_id) VALUES(:uid,:name,:fav,:pid)");
        $stmt->execute([':uid' => (int)$user['id'], ':name' => $name, ':fav' => $isFavorite ? 1 : 0, ':pid' => $parentId]);
        $id = (int)$db->lastInsertId();
        $stmt = $db->prepare("SELECT id, name, is_favorite, parent_id, created_at, user_id FROM projects WHERE id = :id");
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        Http::json([
            'id' => (int)$row['id'],
            'name' => (string)$row['name'],
            'is_favorite' => ((int)$row['is_favorite']) === 1,
            'parent_id' => $row['parent_id'] !== null ? (int)$row['parent_id'] : null,
            'created_at' => Util::sqliteToIso((string)$row['created_at']) ?? Util::nowUtcIso(),
            'user_id' => (int)$row['user_id'],
        ], 201);
    }

    public static function update(array $params): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $projectId = (int)($params['project_id'] ?? 0);
        $body = Http::readJsonBody();
        if ($projectId <= 0) {
            Http::error(422, 'Invalid payload');
        }
        $stmt = $db->prepare("SELECT id FROM projects WHERE user_id = :uid AND id = :pid");
        $stmt->execute([':uid' => (int)$user['id'], ':pid' => $projectId]);
        if (!$stmt->fetch()) {
            Http::error(404, 'Project not found');
        }

        $fields = [];
        $args = [':pid' => $projectId, ':uid' => (int)$user['id']];
        if (array_key_exists('name', $body)) {
            $name = trim((string)$body['name']);
            if ($name === '') {
                Http::error(422, 'Invalid payload');
            }
            $fields[] = 'name = :name';
            $args[':name'] = $name;
        }
        if (array_key_exists('is_favorite', $body)) {
            $fields[] = 'is_favorite = :fav';
            $args[':fav'] = ((bool)$body['is_favorite']) ? 1 : 0;
        }
        if (array_key_exists('parent_id', $body)) {
            $parentId = $body['parent_id'] === null ? null : (int)$body['parent_id'];
            if ($parentId !== null && $parentId > 0) {
                $stmt = $db->prepare("SELECT id FROM projects WHERE user_id = :uid AND id = :pid");
                $stmt->execute([':uid' => (int)$user['id'], ':pid' => $parentId]);
                if (!$stmt->fetch()) {
                    Http::error(404, 'Parent project not found');
                }
            } else {
                $parentId = null;
            }
            $fields[] = 'parent_id = :parent_id';
            $args[':parent_id'] = $parentId;
        }
        if ($fields) {
            $db->prepare("UPDATE projects SET " . implode(', ', $fields) . " WHERE user_id = :uid AND id = :pid")->execute($args);
        }

        $stmt = $db->prepare("SELECT id, name, is_favorite, parent_id, created_at, user_id FROM projects WHERE user_id = :uid AND id = :pid");
        $stmt->execute([':uid' => (int)$user['id'], ':pid' => $projectId]);
        $row = $stmt->fetch();
        Http::json([
            'id' => (int)$row['id'],
            'name' => (string)$row['name'],
            'is_favorite' => ((int)$row['is_favorite']) === 1,
            'parent_id' => $row['parent_id'] !== null ? (int)$row['parent_id'] : null,
            'created_at' => Util::sqliteToIso((string)$row['created_at']) ?? Util::nowUtcIso(),
            'user_id' => (int)$row['user_id'],
        ]);
    }

    public static function delete(array $params): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $projectId = (int)($params['project_id'] ?? 0);
        if ($projectId <= 0) {
            Http::error(422, 'Invalid payload');
        }
        $stmt = $db->prepare("DELETE FROM projects WHERE user_id = :uid AND id = :pid");
        $stmt->execute([':uid' => (int)$user['id'], ':pid' => $projectId]);
        Http::noContent();
    }
}

