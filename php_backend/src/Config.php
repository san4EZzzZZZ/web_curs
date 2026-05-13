<?php
declare(strict_types=1);

namespace Ticklt;

final class Config
{
    public function __construct(
        public readonly string $rootDir,
        public readonly string $databasePath,
        public readonly string $secretKey,
        public readonly string $resetTokenSecret,
        public readonly bool $debug,
        public readonly string $corsOrigin,
    ) {}

    public static function loadFromRoot(string $rootDir): self
    {
        $env = self::readDotEnv($rootDir . DIRECTORY_SEPARATOR . '.env');

        $debug = self::toBool($env['DEBUG'] ?? 'false');
        $secretKey = trim((string)($env['SECRET_KEY'] ?? 'CHANGE_ME'));
        $resetSecret = trim((string)($env['RESET_TOKEN_SECRET'] ?? 'CHANGE_ME_RESET'));

        $databaseUrl = trim((string)($env['DATABASE_URL'] ?? ''));
        // If DATABASE_URL is a sqlite URL, resolve to a local path. Otherwise
        // store the raw URL (e.g. postgres://...) so Db can handle it.
        $databasePath = null;
        if ($databaseUrl !== '') {
            $maybeSqlite = self::resolveSqlitePath($rootDir, $databaseUrl);
            if ($maybeSqlite !== null) {
                $databasePath = $maybeSqlite;
            } else {
                $databasePath = $databaseUrl;
            }
        }
        if ($databasePath === null) {
            $databasePath = $rootDir . DIRECTORY_SEPARATOR . 'php_backend' . DIRECTORY_SEPARATOR . 'dev.db';
        }

        $corsOrigin = trim((string)($env['CORS_ORIGIN'] ?? '*'));

        return new self(
            rootDir: $rootDir,
            databasePath: $databasePath,
            secretKey: $secretKey,
            resetTokenSecret: $resetSecret,
            debug: $debug,
            corsOrigin: $corsOrigin,
        );
    }

    private static function resolveSqlitePath(string $rootDir, string $databaseUrl): ?string
    {
        if ($databaseUrl === '') {
            return null;
        }
        $url = str_replace('\\', '/', $databaseUrl);
        if (str_starts_with($url, 'sqlite:///')) {
            $rel = substr($url, strlen('sqlite:///'));
            $rel = ltrim($rel, '/');
            return $rootDir . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $rel);
        }
        if (str_starts_with($url, 'sqlite:')) {
            $rel = substr($url, strlen('sqlite:'));
            $rel = ltrim($rel, '/');
            if ($rel === '') {
                return null;
            }
            return $rootDir . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $rel);
        }
        return null;
    }

    /** @return array<string,string> */
    private static function readDotEnv(string $path): array
    {
        if (!is_file($path)) {
            return [];
        }
        $lines = file($path, FILE_IGNORE_NEW_LINES);
        if (!is_array($lines)) {
            return [];
        }
        $out = [];
        foreach ($lines as $line) {
            $line = trim($line);
            if ($line === '' || str_starts_with($line, '#')) {
                continue;
            }
            $pos = strpos($line, '=');
            if ($pos === false) {
                continue;
            }
            $key = trim(substr($line, 0, $pos));
            $val = trim(substr($line, $pos + 1));
            $val = trim($val, "\"'");
            if ($key !== '') {
                $out[$key] = $val;
            }
        }
        return $out;
    }

    private static function toBool(string $value): bool
    {
        $raw = strtolower(trim($value));
        return in_array($raw, ['1', 'true', 'yes', 'on', 'debug'], true);
    }
}
