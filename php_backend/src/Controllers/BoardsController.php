<?php
declare(strict_types=1);

namespace Ticklt\Controllers;

use Ticklt\Http;
use Ticklt\Util;

final class BoardsController
{
    public static function list(array $params = []): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $stmt = $db->prepare("SELECT id, name, created_at FROM boards WHERE user_id = :uid ORDER BY id DESC");
        $stmt->execute([':uid' => (int)$user['id']]);
        $items = [];
        while ($b = $stmt->fetch()) {
            $items[] = [
                'id' => (int)$b['id'],
                'name' => (string)$b['name'],
                'created_at' => Util::sqliteToIso((string)$b['created_at']) ?? Util::nowUtcIso(),
                'columns' => self::columnsWithCards((int)$b['id']),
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
        $withDefault = (bool)($body['with_default_columns'] ?? true);
        if ($name === '') {
            Http::error(422, 'Invalid payload');
        }
        $db->prepare("INSERT INTO boards(user_id, name) VALUES(:uid,:name)")
            ->execute([':uid' => (int)$user['id'], ':name' => $name]);
        $boardId = (int)$db->lastInsertId();

        if ($withDefault) {
            $defaults = [
                ['Todo', 0],
                ['In progress', 1],
                ['Done', 2],
            ];
            $stmt = $db->prepare("INSERT INTO board_columns(board_id, title, position) VALUES(:bid,:title,:pos)");
            foreach ($defaults as [$title, $pos]) {
                $stmt->execute([':bid' => $boardId, ':title' => $title, ':pos' => $pos]);
            }
        }

        Http::json(self::getBoardResponse($boardId, (int)$user['id']), 201);
    }

    public static function get(array $params): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $boardId = (int)($params['board_id'] ?? 0);
        if ($boardId <= 0) {
            Http::error(422, 'Invalid payload');
        }
        $stmt = $db->prepare("SELECT id FROM boards WHERE id = :id AND user_id = :uid");
        $stmt->execute([':id' => $boardId, ':uid' => (int)$user['id']]);
        if (!$stmt->fetch()) {
            Http::error(404, 'Board not found');
        }
        Http::json(self::getBoardResponse($boardId, (int)$user['id']));
    }

    public static function update(array $params): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $boardId = (int)($params['board_id'] ?? 0);
        $body = Http::readJsonBody();
        if ($boardId <= 0) {
            Http::error(422, 'Invalid payload');
        }
        if (array_key_exists('name', $body)) {
            $name = trim((string)$body['name']);
            if ($name === '') {
                Http::error(422, 'Invalid payload');
            }
            $db->prepare("UPDATE boards SET name = :name WHERE id = :id AND user_id = :uid")
                ->execute([':name' => $name, ':id' => $boardId, ':uid' => (int)$user['id']]);
        }
        Http::json(self::getBoardResponse($boardId, (int)$user['id']));
    }

    public static function delete(array $params): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $boardId = (int)($params['board_id'] ?? 0);
        if ($boardId <= 0) {
            Http::error(422, 'Invalid payload');
        }
        $db->prepare("DELETE FROM boards WHERE id = :id AND user_id = :uid")
            ->execute([':id' => $boardId, ':uid' => (int)$user['id']]);
        Http::noContent();
    }

    public static function createColumn(array $params): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $boardId = (int)($params['board_id'] ?? 0);
        $body = Http::readJsonBody();
        $title = trim((string)($body['title'] ?? ''));
        $position = isset($body['position']) ? (int)$body['position'] : 0;
        if ($boardId <= 0 || $title === '') {
            Http::error(422, 'Invalid payload');
        }
        $stmt = $db->prepare("SELECT id FROM boards WHERE id = :id AND user_id = :uid");
        $stmt->execute([':id' => $boardId, ':uid' => (int)$user['id']]);
        if (!$stmt->fetch()) {
            Http::error(404, 'Board not found');
        }
        $db->prepare("INSERT INTO board_columns(board_id, title, position) VALUES(:bid,:title,:pos)")
            ->execute([':bid' => $boardId, ':title' => $title, ':pos' => $position]);
        $colId = (int)$db->lastInsertId();
        Http::json([
            'id' => $colId,
            'board_id' => $boardId,
            'title' => $title,
            'position' => $position,
            'cards' => [],
        ], 201);
    }

    public static function updateColumn(array $params): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $columnId = (int)($params['column_id'] ?? 0);
        if ($columnId <= 0) {
            Http::error(422, 'Invalid payload');
        }
        $body = Http::readJsonBody();
        // Ensure column belongs to user via board.
        $stmt = $db->prepare("
            SELECT c.id, c.board_id, c.title, c.position
            FROM board_columns c
            JOIN boards b ON b.id = c.board_id
            WHERE c.id = :cid AND b.user_id = :uid
        ");
        $stmt->execute([':cid' => $columnId, ':uid' => (int)$user['id']]);
        $col = $stmt->fetch();
        if (!is_array($col)) {
            Http::error(404, 'Column not found');
        }
        $title = array_key_exists('title', $body) ? trim((string)$body['title']) : (string)$col['title'];
        $position = array_key_exists('position', $body) ? (int)$body['position'] : (int)$col['position'];
        if ($title === '') {
            Http::error(422, 'Invalid payload');
        }
        $db->prepare("UPDATE board_columns SET title = :t, position = :p WHERE id = :id")
            ->execute([':t' => $title, ':p' => $position, ':id' => $columnId]);
        Http::json([
            'id' => (int)$col['id'],
            'board_id' => (int)$col['board_id'],
            'title' => $title,
            'position' => $position,
            'cards' => self::cardsForColumn($columnId),
        ]);
    }

    public static function deleteColumn(array $params): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $columnId = (int)($params['column_id'] ?? 0);
        if ($columnId <= 0) {
            Http::error(422, 'Invalid payload');
        }
        $stmt = $db->prepare("SELECT c.id FROM board_columns c JOIN boards b ON b.id = c.board_id WHERE c.id = :cid AND b.user_id = :uid");
        $stmt->execute([':cid' => $columnId, ':uid' => (int)$user['id']]);
        if (!$stmt->fetch()) {
            Http::error(404, 'Column not found');
        }
        $db->prepare("DELETE FROM board_columns WHERE id = :id")->execute([':id' => $columnId]);
        Http::noContent();
    }

    public static function createCard(array $params): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $columnId = (int)($params['column_id'] ?? 0);
        $body = Http::readJsonBody();
        $title = trim((string)($body['title'] ?? ''));
        $description = isset($body['description']) ? (string)$body['description'] : null;
        $position = isset($body['position']) ? (int)$body['position'] : 0;
        if ($columnId <= 0 || $title === '') {
            Http::error(422, 'Invalid payload');
        }
        $stmt = $db->prepare("SELECT c.id FROM board_columns c JOIN boards b ON b.id = c.board_id WHERE c.id = :cid AND b.user_id = :uid");
        $stmt->execute([':cid' => $columnId, ':uid' => (int)$user['id']]);
        if (!$stmt->fetch()) {
            Http::error(404, 'Column not found');
        }
        $now = Util::nowSql($db);
        $db->prepare("INSERT INTO board_cards(column_id, title, description, position, created_at, updated_at) VALUES(:cid,:t,:d,:p, $now, $now)")
            ->execute([':cid' => $columnId, ':t' => $title, ':d' => $description, ':p' => $position]);
        $cardId = (int)$db->lastInsertId();
        $stmt = $db->prepare("SELECT id, column_id, title, description, position, created_at, updated_at FROM board_cards WHERE id = :id");
        $stmt->execute([':id' => $cardId]);
        $row = $stmt->fetch();
        Http::json([
            'id' => (int)$row['id'],
            'column_id' => (int)$row['column_id'],
            'title' => (string)$row['title'],
            'description' => $row['description'] !== null ? (string)$row['description'] : null,
            'position' => (int)$row['position'],
            'created_at' => Util::sqliteToIso((string)$row['created_at']) ?? Util::nowUtcIso(),
            'updated_at' => Util::sqliteToIso((string)$row['updated_at']) ?? Util::nowUtcIso(),
        ], 201);
    }

    public static function updateCard(array $params): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $cardId = (int)($params['card_id'] ?? 0);
        if ($cardId <= 0) {
            Http::error(422, 'Invalid payload');
        }
        $body = Http::readJsonBody();
        $stmt = $db->prepare("
            SELECT ca.id, ca.column_id, ca.title, ca.description, ca.position, ca.created_at, ca.updated_at
            FROM board_cards ca
            JOIN board_columns c ON c.id = ca.column_id
            JOIN boards b ON b.id = c.board_id
            WHERE ca.id = :id AND b.user_id = :uid
        ");
        $stmt->execute([':id' => $cardId, ':uid' => (int)$user['id']]);
        $card = $stmt->fetch();
        if (!is_array($card)) {
            Http::error(404, 'Card not found');
        }
        $title = array_key_exists('title', $body) ? trim((string)$body['title']) : (string)$card['title'];
        $description = array_key_exists('description', $body) ? (string)$body['description'] : $card['description'];
        $position = array_key_exists('position', $body) ? (int)$body['position'] : (int)$card['position'];
        $columnId = array_key_exists('column_id', $body) ? (int)$body['column_id'] : (int)$card['column_id'];
        if ($title === '') {
            Http::error(422, 'Invalid payload');
        }
        if ($columnId !== (int)$card['column_id']) {
            $stmt = $db->prepare("SELECT c.id FROM board_columns c JOIN boards b ON b.id = c.board_id WHERE c.id = :cid AND b.user_id = :uid");
            $stmt->execute([':cid' => $columnId, ':uid' => (int)$user['id']]);
            if (!$stmt->fetch()) {
                Http::error(404, 'Column not found');
            }
        }
        $now = Util::nowSql($db);
        $db->prepare("UPDATE board_cards SET column_id = :cid, title = :t, description = :d, position = :p, updated_at = $now WHERE id = :id")
            ->execute([':cid' => $columnId, ':t' => $title, ':d' => $description, ':p' => $position, ':id' => $cardId]);
        $stmt = $db->prepare("SELECT id, column_id, title, description, position, created_at, updated_at FROM board_cards WHERE id = :id");
        $stmt->execute([':id' => $cardId]);
        $row = $stmt->fetch();
        Http::json([
            'id' => (int)$row['id'],
            'column_id' => (int)$row['column_id'],
            'title' => (string)$row['title'],
            'description' => $row['description'] !== null ? (string)$row['description'] : null,
            'position' => (int)$row['position'],
            'created_at' => Util::sqliteToIso((string)$row['created_at']) ?? Util::nowUtcIso(),
            'updated_at' => Util::sqliteToIso((string)$row['updated_at']) ?? Util::nowUtcIso(),
        ]);
    }

    public static function deleteCard(array $params): void
    {
        $db = $GLOBALS['ticklt_db'];
        $user = $GLOBALS['ticklt_user'];
        $cardId = (int)($params['card_id'] ?? 0);
        if ($cardId <= 0) {
            Http::error(422, 'Invalid payload');
        }
        $stmt = $db->prepare("
            SELECT ca.id
            FROM board_cards ca
            JOIN board_columns c ON c.id = ca.column_id
            JOIN boards b ON b.id = c.board_id
            WHERE ca.id = :id AND b.user_id = :uid
        ");
        $stmt->execute([':id' => $cardId, ':uid' => (int)$user['id']]);
        if (!$stmt->fetch()) {
            Http::error(404, 'Card not found');
        }
        $db->prepare("DELETE FROM board_cards WHERE id = :id")->execute([':id' => $cardId]);
        Http::noContent();
    }

    /** @return array<int,array<string,mixed>> */
    private static function columnsWithCards(int $boardId): array
    {
        $db = $GLOBALS['ticklt_db'];
        $stmt = $db->prepare("SELECT id, title, position FROM board_columns WHERE board_id = :bid ORDER BY position ASC, id ASC");
        $stmt->execute([':bid' => $boardId]);
        $cols = [];
        while ($c = $stmt->fetch()) {
            $cols[] = [
                'id' => (int)$c['id'],
                'board_id' => $boardId,
                'title' => (string)$c['title'],
                'position' => (int)$c['position'],
                'cards' => self::cardsForColumn((int)$c['id']),
            ];
        }
        return $cols;
    }

    /** @return array<int,array<string,mixed>> */
    private static function cardsForColumn(int $columnId): array
    {
        $db = $GLOBALS['ticklt_db'];
        $stmt = $db->prepare("SELECT id, column_id, title, description, position, created_at, updated_at FROM board_cards WHERE column_id = :cid ORDER BY position ASC, id ASC");
        $stmt->execute([':cid' => $columnId]);
        $cards = [];
        while ($row = $stmt->fetch()) {
            $cards[] = [
                'id' => (int)$row['id'],
                'column_id' => (int)$row['column_id'],
                'title' => (string)$row['title'],
                'description' => $row['description'] !== null ? (string)$row['description'] : null,
                'position' => (int)$row['position'],
                'created_at' => Util::sqliteToIso((string)$row['created_at']) ?? Util::nowUtcIso(),
                'updated_at' => Util::sqliteToIso((string)$row['updated_at']) ?? Util::nowUtcIso(),
            ];
        }
        return $cards;
    }

    /** @return array<string,mixed> */
    private static function getBoardResponse(int $boardId, int $userId): array
    {
        $db = $GLOBALS['ticklt_db'];
        $stmt = $db->prepare("SELECT id, name, created_at FROM boards WHERE id = :id AND user_id = :uid");
        $stmt->execute([':id' => $boardId, ':uid' => $userId]);
        $b = $stmt->fetch();
        if (!is_array($b)) {
            Http::error(404, 'Board not found');
        }
        return [
            'id' => (int)$b['id'],
            'name' => (string)$b['name'],
            'created_at' => Util::sqliteToIso((string)$b['created_at']) ?? Util::nowUtcIso(),
            'columns' => self::columnsWithCards((int)$b['id']),
        ];
    }
}

