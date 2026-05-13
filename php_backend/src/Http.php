<?php
declare(strict_types=1);

namespace Ticklt;

final class Http
{
    public static function json(mixed $data, int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function noContent(): never
    {
        http_response_code(204);
        exit;
    }

    public static function error(int $status, string $detail): never
    {
        self::json(['detail' => $detail], $status);
    }

    /** @return array<string,mixed> */
    public static function readJsonBody(): array
    {
        $raw = file_get_contents('php://input');
        if ($raw === false || trim($raw) === '') {
            return [];
        }
        $decoded = json_decode($raw, true);
        if (!is_array($decoded)) {
            self::error(422, 'Invalid JSON');
        }
        return $decoded;
    }

    public static function cors(): void
    {
        $origin = $GLOBALS['ticklt_config']->corsOrigin ?? '*';
        header('Access-Control-Allow-Origin: ' . ($origin === '' ? '*' : $origin));
        header('Access-Control-Allow-Headers: Authorization, Content-Type');
        header('Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS');
    }
}

