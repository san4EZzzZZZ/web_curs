<?php
declare(strict_types=1);

namespace Ticklt;

use DateTimeImmutable;
use DateTimeZone;
use PDO;

final class Util
{
    public static function nowUtcIso(): string
    {
        return (new DateTimeImmutable('now', new DateTimeZone('UTC')))->format('c');
    }

    public static function sqliteToIso(?string $value): ?string
    {
        if ($value === null || trim($value) === '') {
            return null;
        }
        // SQLite default: "YYYY-MM-DD HH:MM:SS"
        $raw = str_replace(' ', 'T', trim($value));
        if (!str_contains($raw, 'Z') && !str_contains($raw, '+')) {
            $raw .= 'Z';
        }
        try {
            return (new DateTimeImmutable($raw))->format('c');
        } catch (\Throwable) {
            return null;
        }
    }

    public static function nowSql(PDO $db): string
    {
        $driver = $db->getAttribute(PDO::ATTR_DRIVER_NAME);
        if ($driver === 'sqlite') {
            return "datetime('now')";
        }
        // default to Postgres-compatible
        return 'NOW()';
    }

    /** @param array<int,mixed> $items */
    public static function uniqueInts(array $items): array
    {
        $out = [];
        $seen = [];
        foreach ($items as $v) {
            $i = (int)$v;
            if ($i <= 0) {
                continue;
            }
            if (isset($seen[$i])) {
                continue;
            }
            $seen[$i] = true;
            $out[] = $i;
        }
        return $out;
    }

    /** @param array<int,mixed> $items */
    public static function uniqueTags(array $items): array
    {
        $out = [];
        $seen = [];
        foreach ($items as $v) {
            $name = trim((string)$v);
            if ($name === '') {
                continue;
            }
            if (mb_strlen($name) > 32) {
                $name = mb_substr($name, 0, 32);
            }
            $key = mb_strtolower($name);
            if (isset($seen[$key])) {
                continue;
            }
            $seen[$key] = true;
            $out[] = $name;
        }
        return $out;
    }
}

