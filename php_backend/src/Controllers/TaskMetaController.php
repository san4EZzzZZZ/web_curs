<?php
declare(strict_types=1);

namespace Ticklt\Controllers;

use Ticklt\Http;

final class TaskMetaController
{
    public static function listLabels(array $params = []): void
    {
        self::listGeneric('task_label_presets');
    }

    public static function createLabel(array $params = []): void
    {
        self::createGeneric('task_label_presets');
    }

    public static function updateLabel(array $params): void
    {
        self::updateGeneric('task_label_presets', (int)($params['label_id'] ?? 0));
    }

    public static function deleteLabel(array $params): void
    {
        self::deleteGeneric('task_label_presets', (int)($params['label_id'] ?? 0));
    }

    public static function listColors(array $params = []): void
    {
        self::listGeneric('task_color_presets');
    }

    public static function createColor(array $params = []): void
    {
        self::createGeneric('task_color_presets');
    }

    public static function updateColor(array $params): void
    {
        self::updateGeneric('task_color_presets', (int)($params['color_id'] ?? 0));
    }

    public static function deleteColor(array $params): void
    {
        self::deleteGeneric('task_color_presets', (int)($params['color_id'] ?? 0));
    }

    private static function listGeneric(string $table): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $stmt = $db->prepare("SELECT id, name, color FROM {$table} WHERE user_id = :uid ORDER BY id ASC");
        $stmt->execute([':uid' => (int)$user['id']]);
        $items = [];
        while ($row = $stmt->fetch()) {
            $items[] = ['id' => (int)$row['id'], 'name' => (string)$row['name'], 'color' => (string)$row['color']];
        }
        Http::json($items);
    }

    private static function createGeneric(string $table): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $body = Http::readJsonBody();
        $name = trim((string)($body['name'] ?? ''));
        $color = trim((string)($body['color'] ?? ''));
        if ($name === '' || $color === '') {
            Http::error(422, 'Invalid payload');
        }
        $stmt = $db->prepare("INSERT INTO {$table}(user_id, name, color) VALUES(:uid,:name,:color)");
        $stmt->execute([':uid' => (int)$user['id'], ':name' => $name, ':color' => $color]);
        $id = (int)$db->lastInsertId();
        Http::json(['id' => $id, 'name' => $name, 'color' => $color], 201);
    }

    private static function updateGeneric(string $table, int $id): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        if ($id <= 0) {
            Http::error(422, 'Invalid payload');
        }
        $body = Http::readJsonBody();

        $stmt = $db->prepare("SELECT id, name, color FROM {$table} WHERE user_id = :uid AND id = :id");
        $stmt->execute([':uid' => (int)$user['id'], ':id' => $id]);
        $row = $stmt->fetch();
        if (!is_array($row)) {
            Http::error(404, 'Not found');
        }
        $name = array_key_exists('name', $body) ? trim((string)$body['name']) : (string)$row['name'];
        $color = array_key_exists('color', $body) ? trim((string)$body['color']) : (string)$row['color'];
        if ($name === '' || $color === '') {
            Http::error(422, 'Invalid payload');
        }
        $db->prepare("UPDATE {$table} SET name = :name, color = :color WHERE user_id = :uid AND id = :id")
            ->execute([':name' => $name, ':color' => $color, ':uid' => (int)$user['id'], ':id' => $id]);
        Http::json(['id' => $id, 'name' => $name, 'color' => $color]);
    }

    private static function deleteGeneric(string $table, int $id): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        if ($id <= 0) {
            Http::error(422, 'Invalid payload');
        }
        $db->prepare("DELETE FROM {$table} WHERE user_id = :uid AND id = :id")->execute([':uid' => (int)$user['id'], ':id' => $id]);
        Http::noContent();
    }
}

