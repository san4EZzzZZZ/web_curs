<?php
declare(strict_types=1);

namespace Ticklt\Controllers;

use Ticklt\Http;
use Ticklt\Util;

final class TasksController
{
    private const MAX_FILES_PER_TASK = 5;
    private const MAX_FILE_SIZE_BYTES = 10485760; // 10MB

    public static function list(array $params = []): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $stmt = $db->prepare("SELECT * FROM tasks WHERE user_id = :uid ORDER BY sort_order DESC, id DESC");
        $stmt->execute([':uid' => (int)$user['id']]);
        $items = [];
        while ($row = $stmt->fetch()) {
            $items[] = self::taskReadFromRow($row);
        }
        Http::json($items);
    }

    public static function create(array $params = []): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $body = Http::readJsonBody();

        $title = trim((string)($body['title'] ?? ''));
        if ($title === '') {
            Http::error(422, 'Invalid payload');
        }

        $sortOrder = self::nextSortOrder((int)$user['id']);

        $stmt = $db->prepare("
            INSERT INTO tasks(user_id, title, description, status, priority, due_date, is_favorite, is_unread, section, color, assignee_employee_id, project_id, parent_task_id, workflow_status, sort_order)
            VALUES(:uid,:t,:d,:s,:p,:due,:fav,:unread,:section,:color,:assignee,:project,:parent,:wf,:so)
        ");
        $stmt->execute([
            ':uid' => (int)$user['id'],
            ':t' => $title,
            ':d' => array_key_exists('description', $body) ? ($body['description'] !== null ? (string)$body['description'] : null) : null,
            ':s' => self::normalizeEnum((string)($body['status'] ?? 'todo'), ['todo','in_progress','done']),
            ':p' => self::normalizeEnum((string)($body['priority'] ?? 'medium'), ['low','medium','high']),
            ':due' => isset($body['due_date']) && $body['due_date'] ? self::normalizeIsoDate((string)$body['due_date']) : null,
            ':fav' => (bool)($body['is_favorite'] ?? false) ? 1 : 0,
            ':unread' => (bool)($body['is_unread'] ?? false) ? 1 : 0,
            ':section' => trim((string)($body['section'] ?? 'tasks')) ?: 'tasks',
            ':color' => isset($body['color']) ? (string)$body['color'] : null,
            ':assignee' => isset($body['assignee_employee_id']) ? (int)$body['assignee_employee_id'] : null,
            ':project' => isset($body['project_id']) ? (int)$body['project_id'] : null,
            ':parent' => isset($body['parent_task_id']) ? (int)$body['parent_task_id'] : null,
            ':wf' => trim((string)($body['workflow_status'] ?? 'not_started')) ?: 'not_started',
            ':so' => $sortOrder,
        ]);
        $taskId = (int)$db->lastInsertId();

        $assignees = is_array($body['assignee_employee_ids'] ?? null) ? Util::uniqueInts($body['assignee_employee_ids']) : [];
        $tags = is_array($body['tags'] ?? null) ? Util::uniqueTags($body['tags']) : [];
        self::setAssignees($taskId, (int)$user['id'], $assignees);
        self::setTags($taskId, (int)$user['id'], $tags);

        Http::json(self::getTask((int)$user['id'], $taskId), 201);
    }

    public static function createInbox(array $params = []): void
    {
        self::createFromMultipart(defaultStatus: 'todo', defaultPriority: 'medium', defaultSection: 'tasks');
    }

    public static function createWithFiles(array $params = []): void
    {
        $status = isset($_POST['status']) ? (string)$_POST['status'] : 'todo';
        $priority = isset($_POST['priority']) ? (string)$_POST['priority'] : 'medium';
        $section = isset($_POST['section']) ? (string)$_POST['section'] : 'tasks';
        self::createFromMultipart(defaultStatus: $status, defaultPriority: $priority, defaultSection: $section);
    }

    public static function reorder(array $params = []): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $body = Http::readJsonBody();
        if (!is_array($body['task_ids'] ?? null)) {
            Http::error(422, 'Invalid payload');
        }
        $ids = Util::uniqueInts($body['task_ids']);
        if (!$ids) {
            Http::error(422, 'Invalid payload');
        }
        // Verify ownership
        $in = implode(',', array_fill(0, count($ids), '?'));
        $stmt = $db->prepare("SELECT id FROM tasks WHERE user_id = ? AND id IN ($in)");
        $stmt->execute(array_merge([(int)$user['id']], $ids));
        $found = [];
        while ($row = $stmt->fetch()) {
            $found[(int)$row['id']] = true;
        }
        if (count($found) !== count($ids)) {
            Http::error(400, 'Некорректный список задач');
        }
        $stmt = $db->prepare("UPDATE tasks SET sort_order = :so WHERE user_id = :uid AND id = :id");
        foreach ($ids as $idx => $id) {
            $stmt->execute([':so' => ($idx + 1) * 10, ':uid' => (int)$user['id'], ':id' => $id]);
        }
        Http::noContent();
    }

    public static function get(array $params): void
    {
        $user = $GLOBALS['ticklt_user'];
        $taskId = (int)($params['task_id'] ?? 0);
        if ($taskId <= 0) {
            Http::error(422, 'Invalid payload');
        }
        Http::json(self::getTask((int)$user['id'], $taskId));
    }

    public static function update(array $params): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $taskId = (int)($params['task_id'] ?? 0);
        if ($taskId <= 0) {
            Http::error(422, 'Invalid payload');
        }
        self::getTask((int)$user['id'], $taskId); // ensure exists
        $body = Http::readJsonBody();

        $fields = [];
        $args = [':uid' => (int)$user['id'], ':id' => $taskId];

        $map = [
            'title' => fn($v) => trim((string)$v),
            'description' => fn($v) => $v === null ? null : (string)$v,
            'status' => fn($v) => self::normalizeEnum((string)$v, ['todo','in_progress','done']),
            'priority' => fn($v) => self::normalizeEnum((string)$v, ['low','medium','high']),
            'due_date' => fn($v) => $v === null ? null : self::normalizeIsoDate((string)$v),
            'color' => fn($v) => $v === null ? null : (string)$v,
            'assignee_employee_id' => fn($v) => $v === null ? null : (int)$v,
            'project_id' => fn($v) => $v === null ? null : (int)$v,
            'parent_task_id' => fn($v) => $v === null ? null : (int)$v,
            'workflow_status' => fn($v) => trim((string)$v) ?: 'not_started',
            'is_unread' => fn($v) => ((bool)$v) ? 1 : 0,
        ];

        foreach ($map as $key => $fn) {
            if (!array_key_exists($key, $body)) {
                continue;
            }
            $val = $fn($body[$key]);
            if ($key === 'title' && $val === '') {
                Http::error(422, 'Invalid payload');
            }
            $fields[] = "{$key} = :{$key}";
            $args[":{$key}"] = $val;
        }

        if ($fields) {
            $db->prepare("UPDATE tasks SET " . implode(', ', $fields) . " WHERE user_id = :uid AND id = :id")->execute($args);
        }

        if (array_key_exists('assignee_employee_ids', $body)) {
            $assignees = is_array($body['assignee_employee_ids']) ? Util::uniqueInts($body['assignee_employee_ids']) : [];
            self::setAssignees($taskId, (int)$user['id'], $assignees);
        }
        if (array_key_exists('tags', $body)) {
            $tags = is_array($body['tags']) ? Util::uniqueTags($body['tags']) : [];
            self::setTags($taskId, (int)$user['id'], $tags);
        }

        Http::json(self::getTask((int)$user['id'], $taskId));
    }

    public static function delete(array $params): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $taskId = (int)($params['task_id'] ?? 0);
        if ($taskId <= 0) {
            Http::error(422, 'Invalid payload');
        }
        $db->prepare("DELETE FROM tasks WHERE user_id = :uid AND id = :id")->execute([':uid' => (int)$user['id'], ':id' => $taskId]);
        Http::noContent();
    }

    public static function getAttachment(array $params): void
    {
        $db = $GLOBALS['ticklt_db'];
        $config = $GLOBALS['ticklt_config'];
        $user = $GLOBALS['ticklt_user'];
        $taskId = (int)($params['task_id'] ?? 0);
        $fileId = (int)($params['file_id'] ?? 0);
        if ($taskId <= 0 || $fileId <= 0) {
            Http::error(422, 'Invalid payload');
        }
        self::getTask((int)$user['id'], $taskId);
        $stmt = $db->prepare("SELECT id, original_name, stored_name, content_type FROM task_files WHERE id = :fid AND task_id = :tid");
        $stmt->execute([':fid' => $fileId, ':tid' => $taskId]);
        $row = $stmt->fetch();
        if (!is_array($row)) {
            Http::error(404, 'Файл не найден');
        }
        $path = $config->rootDir . DIRECTORY_SEPARATOR . 'app' . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'task_files' . DIRECTORY_SEPARATOR . (string)$row['stored_name'];
        if (!is_file($path)) {
            Http::error(404, 'Файл отсутствует на диске');
        }
        $raw = file_get_contents($path);
        if ($raw === false) {
            Http::error(500, 'Не удалось прочитать файл');
        }
        $data = gzdecode($raw);
        if ($data === false) {
            Http::error(500, 'Не удалось прочитать файл');
        }
        $media = trim((string)$row['content_type']) ?: 'application/octet-stream';
        $filename = (string)$row['original_name'];
        $download = isset($_GET['download']) && ($_GET['download'] === '1' || $_GET['download'] === 'true');

        $previewable = str_starts_with($media, 'image/')
            || $media === 'application/pdf'
            || str_starts_with($media, 'text/');
        $disposition = ($download || !$previewable) ? 'attachment' : 'inline';

        $safeAscii = preg_replace('/[^\\x20-\\x7E]/', '_', $filename) ?? 'file';
        $safeAscii = str_replace(['"', '\\'], '_', $safeAscii);
        $safeAscii = substr($safeAscii, 0, 200);
        $quoted = rawurlencode($filename);

        header('Content-Type: ' . $media);
        header("Content-Disposition: {$disposition}; filename=\"{$safeAscii}\"; filename*=UTF-8''{$quoted}");
        echo $data;
        exit;
    }

    // ---- internals ----

    private static function createFromMultipart(string $defaultStatus, string $defaultPriority, string $defaultSection): void
    {
        $db = $GLOBALS['ticklt_db'];
        $config = $GLOBALS['ticklt_config'];
        $user = $GLOBALS['ticklt_user'];

        $title = trim((string)($_POST['title'] ?? ''));
        $description = isset($_POST['description']) ? trim((string)$_POST['description']) : '';
        $color = isset($_POST['color']) ? (string)$_POST['color'] : null;
        $assigneeEmployeeId = isset($_POST['assignee_employee_id']) && $_POST['assignee_employee_id'] !== '' ? (int)$_POST['assignee_employee_id'] : null;
        $projectId = isset($_POST['project_id']) && $_POST['project_id'] !== '' ? (int)$_POST['project_id'] : null;
        $parentTaskId = isset($_POST['parent_task_id']) && $_POST['parent_task_id'] !== '' ? (int)$_POST['parent_task_id'] : null;
        $dueDate = isset($_POST['due_date']) && trim((string)$_POST['due_date']) !== '' ? self::normalizeIsoDate((string)$_POST['due_date']) : null;

        if ($title === '') {
            Http::error(422, 'Invalid payload');
        }

        $assigneeIdsCsv = (string)($_POST['assignee_employee_ids'] ?? '');
        $tagCsv = (string)($_POST['tags'] ?? '');
        $assigneeIds = $assigneeIdsCsv !== '' ? array_map('trim', explode(',', $assigneeIdsCsv)) : [];
        $assigneeIds = Util::uniqueInts($assigneeIds);
        $tags = $tagCsv !== '' ? array_map('trim', explode(',', $tagCsv)) : [];
        $tags = Util::uniqueTags($tags);

        $files = self::normalizeFilesArray($_FILES['files'] ?? null);
        if (count($files) > self::MAX_FILES_PER_TASK) {
            Http::error(400, 'Можно прикрепить не более 5 файлов');
        }

        $sortOrder = self::nextSortOrder((int)$user['id']);
        $status = self::normalizeEnum($defaultStatus ?: 'todo', ['todo','in_progress','done']);
        $priority = self::normalizeEnum($defaultPriority ?: 'medium', ['low','medium','high']);
        $section = trim($defaultSection) ?: 'tasks';

        $db->prepare("
            INSERT INTO tasks(user_id, title, description, status, priority, due_date, section, color, assignee_employee_id, project_id, parent_task_id, workflow_status, sort_order)
            VALUES(:uid,:t,:d,:s,:p,:due,:section,:color,:assignee,:project,:parent,'not_started',:so)
        ")->execute([
            ':uid' => (int)$user['id'],
            ':t' => $title,
            ':d' => ($description !== '' ? $description : null),
            ':s' => $status,
            ':p' => $priority,
            ':due' => $dueDate,
            ':section' => $section,
            ':color' => $color,
            ':assignee' => $assigneeEmployeeId,
            ':project' => $projectId,
            ':parent' => $parentTaskId,
            ':so' => $sortOrder,
        ]);
        $taskId = (int)$db->lastInsertId();

        self::setAssignees($taskId, (int)$user['id'], $assigneeIds);
        self::setTags($taskId, (int)$user['id'], $tags);
        self::storeFiles($config->rootDir, $taskId, $files);

        Http::json(self::getTask((int)$user['id'], $taskId), 201);
    }

    /** @return array<int,array{tmp_name:string,name:string,type:string,size:int,error:int}> */
    private static function normalizeFilesArray(mixed $files): array
    {
        if (!is_array($files) || !isset($files['tmp_name'])) {
            return [];
        }
        // Single file
        if (is_string($files['tmp_name'])) {
            return [[
                'tmp_name' => (string)$files['tmp_name'],
                'name' => (string)($files['name'] ?? 'file'),
                'type' => (string)($files['type'] ?? 'application/octet-stream'),
                'size' => (int)($files['size'] ?? 0),
                'error' => (int)($files['error'] ?? 0),
            ]];
        }
        $out = [];
        $count = is_array($files['tmp_name']) ? count($files['tmp_name']) : 0;
        for ($i = 0; $i < $count; $i++) {
            $out[] = [
                'tmp_name' => (string)($files['tmp_name'][$i] ?? ''),
                'name' => (string)($files['name'][$i] ?? 'file'),
                'type' => (string)($files['type'][$i] ?? 'application/octet-stream'),
                'size' => (int)($files['size'][$i] ?? 0),
                'error' => (int)($files['error'][$i] ?? 0),
            ];
        }
        return array_values(array_filter($out, fn($f) => $f['tmp_name'] !== ''));
    }

    /** @param array<int,array{tmp_name:string,name:string,type:string,size:int,error:int}> $files */
    private static function storeFiles(string $rootDir, int $taskId, array $files): void
    {
        $db = $GLOBALS['ticklt_db'];
        if (!$files) {
            return;
        }
        $storageDir = $rootDir . DIRECTORY_SEPARATOR . 'app' . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'task_files';
        if (!is_dir($storageDir)) {
            @mkdir($storageDir, 0777, true);
        }
        foreach ($files as $file) {
            if ((int)$file['error'] !== UPLOAD_ERR_OK) {
                continue;
            }
            $size = (int)$file['size'];
            if ($size > self::MAX_FILE_SIZE_BYTES) {
                Http::error(400, "Файл {$file['name']} превышает 10 МБ");
            }
            $content = file_get_contents($file['tmp_name']);
            if ($content === false) {
                continue;
            }
            if (strlen($content) > self::MAX_FILE_SIZE_BYTES) {
                Http::error(400, "Файл {$file['name']} превышает 10 МБ");
            }
            $storedName = bin2hex(random_bytes(16)) . '.gz';
            $compressed = gzencode($content, 9);
            file_put_contents($storageDir . DIRECTORY_SEPARATOR . $storedName, $compressed);
            $db->prepare("INSERT INTO task_files(task_id, original_name, stored_name, content_type, size_bytes) VALUES(:tid,:on,:sn,:ct,:sz)")
                ->execute([
                    ':tid' => $taskId,
                    ':on' => $file['name'] ?: 'file',
                    ':sn' => $storedName,
                    ':ct' => $file['type'] ?: 'application/octet-stream',
                    ':sz' => strlen($content),
                ]);
        }
    }

    private static function nextSortOrder(int $userId): int
    {
        $db = $GLOBALS['ticklt_db'];
        $stmt = $db->prepare("SELECT COALESCE(MAX(sort_order), 0) AS mx FROM tasks WHERE user_id = :uid");
        $stmt->execute([':uid' => $userId]);
        $row = $stmt->fetch();
        $mx = is_array($row) ? (int)$row['mx'] : 0;
        return $mx + 10;
    }

    private static function normalizeEnum(string $value, array $allowed): string
    {
        $v = trim(strtolower($value));
        if ($v === '') {
            return $allowed[0];
        }
        if (!in_array($v, $allowed, true)) {
            Http::error(422, 'Invalid task status or priority');
        }
        return $v;
    }

    private static function normalizeIsoDate(string $value): string
    {
        $v = trim($value);
        if ($v === '') {
            return '';
        }
        $v = str_replace('Z', '+00:00', $v);
        try {
            $dt = new \DateTimeImmutable($v);
            return $dt->format('c');
        } catch (\Throwable) {
            Http::error(422, 'Invalid due_date');
        }
    }

    /** @return array<string,mixed> */
    private static function getTask(int $userId, int $taskId): array
    {
        $db = $GLOBALS['ticklt_db'];
        $stmt = $db->prepare("SELECT * FROM tasks WHERE user_id = :uid AND id = :id");
        $stmt->execute([':uid' => $userId, ':id' => $taskId]);
        $row = $stmt->fetch();
        if (!is_array($row)) {
            Http::error(404, 'Task not found');
        }
        return self::taskReadFromRow($row);
    }

    /** @param array<string,mixed> $row */
    private static function taskReadFromRow(array $row): array
    {
        $taskId = (int)$row['id'];
        $userId = (int)$row['user_id'];
        return [
            'id' => $taskId,
            'user_id' => $userId,
            'title' => (string)$row['title'],
            'description' => $row['description'] !== null ? (string)$row['description'] : null,
            'status' => (string)$row['status'],
            'priority' => (string)$row['priority'],
            'due_date' => $row['due_date'] !== null ? (string)$row['due_date'] : null,
            'is_favorite' => ((int)$row['is_favorite']) === 1,
            'is_unread' => ((int)$row['is_unread']) === 1,
            'section' => (string)$row['section'],
            'color' => $row['color'] !== null ? (string)$row['color'] : null,
            'assignee_employee_id' => $row['assignee_employee_id'] !== null ? (int)$row['assignee_employee_id'] : null,
            'project_id' => $row['project_id'] !== null ? (int)$row['project_id'] : null,
            'parent_task_id' => $row['parent_task_id'] !== null ? (int)$row['parent_task_id'] : null,
            'workflow_status' => (string)$row['workflow_status'],
            'sort_order' => (int)$row['sort_order'],
            'assignee_employee_ids' => self::getAssigneeIds($taskId),
            'tags' => self::getTags($userId, $taskId),
            'attachments' => self::getAttachments($taskId),
        ];
    }

    /** @return array<int,int> */
    private static function getAssigneeIds(int $taskId): array
    {
        $db = $GLOBALS['ticklt_db'];
        $stmt = $db->prepare("SELECT employee_id FROM task_assignees WHERE task_id = :tid ORDER BY employee_id ASC");
        $stmt->execute([':tid' => $taskId]);
        $ids = [];
        while ($row = $stmt->fetch()) {
            $ids[] = (int)$row['employee_id'];
        }
        return $ids;
    }

    /** @return array<int,string> */
    private static function getTags(int $userId, int $taskId): array
    {
        $db = $GLOBALS['ticklt_db'];
        $stmt = $db->prepare("
            SELECT t.name
            FROM task_tag_links l
            JOIN task_tags t ON t.id = l.tag_id
            WHERE l.task_id = :tid AND t.user_id = :uid
            ORDER BY t.id ASC
        ");
        $stmt->execute([':tid' => $taskId, ':uid' => $userId]);
        $tags = [];
        while ($row = $stmt->fetch()) {
            $tags[] = (string)$row['name'];
        }
        return $tags;
    }

    /** @return array<int,array<string,mixed>> */
    private static function getAttachments(int $taskId): array
    {
        $db = $GLOBALS['ticklt_db'];
        $stmt = $db->prepare("SELECT id, original_name, content_type, size_bytes FROM task_files WHERE task_id = :tid ORDER BY id ASC");
        $stmt->execute([':tid' => $taskId]);
        $out = [];
        while ($row = $stmt->fetch()) {
            $out[] = [
                'id' => (int)$row['id'],
                'original_name' => (string)$row['original_name'],
                'content_type' => (string)$row['content_type'],
                'size_bytes' => (int)$row['size_bytes'],
            ];
        }
        return $out;
    }

    /** @param array<int,int> $employeeIds */
    private static function setAssignees(int $taskId, int $userId, array $employeeIds): void
    {
        $db = $GLOBALS['ticklt_db'];
        $db->prepare("DELETE FROM task_assignees WHERE task_id = :tid")->execute([':tid' => $taskId]);
        if (!$employeeIds) {
            return;
        }
        // Validate employees belong to user.
        $in = implode(',', array_fill(0, count($employeeIds), '?'));
        $stmt = $db->prepare("SELECT employee_id FROM employee_departments WHERE user_id = ? AND employee_id IN ($in)");
        $stmt->execute(array_merge([$userId], $employeeIds));
        $allowed = [];
        while ($row = $stmt->fetch()) {
            $allowed[(int)$row['employee_id']] = true;
        }
        foreach ($employeeIds as $eid) {
            if (!isset($allowed[$eid])) {
                Http::error(404, 'Assignee not found');
            }
        }
        $stmt = $db->prepare("INSERT OR IGNORE INTO task_assignees(task_id, employee_id) VALUES(:tid,:eid)");
        foreach ($employeeIds as $eid) {
            $stmt->execute([':tid' => $taskId, ':eid' => $eid]);
        }
    }

    /** @param array<int,string> $tags */
    private static function setTags(int $taskId, int $userId, array $tags): void
    {
        $db = $GLOBALS['ticklt_db'];
        $db->prepare("DELETE FROM task_tag_links WHERE task_id = :tid")->execute([':tid' => $taskId]);
        if (!$tags) {
            return;
        }
        foreach ($tags as $name) {
            $stmt = $db->prepare("SELECT id FROM task_tags WHERE user_id = :uid AND lower(name) = lower(:name)");
            $stmt->execute([':uid' => $userId, ':name' => $name]);
            $row = $stmt->fetch();
            if (is_array($row)) {
                $tagId = (int)$row['id'];
            } else {
                $db->prepare("INSERT INTO task_tags(user_id, name) VALUES(:uid,:name)")
                    ->execute([':uid' => $userId, ':name' => $name]);
                $tagId = (int)$db->lastInsertId();
            }
            $db->prepare("INSERT OR IGNORE INTO task_tag_links(task_id, tag_id) VALUES(:tid,:gid)")
                ->execute([':tid' => $taskId, ':gid' => $tagId]);
        }
    }
}

