<?php
declare(strict_types=1);

namespace Ticklt;

use PDO;

final class Db
{
    public static function connectAndMigrate(Config $config): PDO
    {
        $dbSpec = $config->databasePath;

        // Postgres URL (supports postgres://, postgresql:// and variants
        // like postgresql+asyncpg://)
        if (preg_match('#^postgres(?:ql)?(?:\+[^:]+)?://#i', $dbSpec)) {
            $parts = parse_url($dbSpec);
            $host = $parts['host'] ?? '127.0.0.1';
            $port = $parts['port'] ?? 5432;
            $user = $parts['user'] ?? null;
            $pass = $parts['pass'] ?? null;
            $dbName = ltrim($parts['path'] ?? '', '/');

            $dsn = sprintf('pgsql:host=%s;port=%s;dbname=%s', $host, $port, $dbName);
            $pdo = new PDO($dsn, $user, $pass, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            ]);

            self::migratePostgres($pdo);
            return $pdo;
        }

        // Otherwise assume a sqlite file path
        $dir = dirname($dbSpec);
        if (!is_dir($dir)) {
            @mkdir($dir, 0777, true);
        }

        $pdo = new PDO('sqlite:' . $dbSpec, null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);

        $pdo->exec('PRAGMA foreign_keys = ON;');
        self::migrateSqlite($pdo);
        return $pdo;
    }

    private static function migrateSqlite(PDO $db): void
    {
        $db->exec("
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL UNIQUE,
                full_name TEXT NOT NULL DEFAULT '',
                marketing_consent INTEGER NOT NULL DEFAULT 0,
                hashed_password TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
        ");

        $db->exec("
            CREATE TABLE IF NOT EXISTS departments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                is_default INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
        ");

        $db->exec("
            CREATE TABLE IF NOT EXISTS employees (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL UNIQUE,
                full_name TEXT NOT NULL DEFAULT ''
            );
        ");

        $db->exec("
            CREATE TABLE IF NOT EXISTS employee_departments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                employee_id INTEGER NOT NULL,
                department_id INTEGER NOT NULL,
                role TEXT NOT NULL DEFAULT 'member',
                UNIQUE(user_id, employee_id),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
                FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE CASCADE
            );
        ");

        $db->exec("
            CREATE TABLE IF NOT EXISTS projects (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                is_favorite INTEGER NOT NULL DEFAULT 0,
                parent_id INTEGER NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (parent_id) REFERENCES projects(id) ON DELETE CASCADE
            );
        ");

        $db->exec("
            CREATE TABLE IF NOT EXISTS tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                description TEXT NULL,
                status TEXT NOT NULL DEFAULT 'todo',
                priority TEXT NOT NULL DEFAULT 'medium',
                due_date TEXT NULL,
                is_favorite INTEGER NOT NULL DEFAULT 0,
                is_unread INTEGER NOT NULL DEFAULT 0,
                section TEXT NOT NULL DEFAULT 'tasks',
                color TEXT NULL,
                assignee_employee_id INTEGER NULL,
                project_id INTEGER NULL,
                parent_task_id INTEGER NULL,
                workflow_status TEXT NOT NULL DEFAULT 'not_started',
                sort_order INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL,
                FOREIGN KEY (parent_task_id) REFERENCES tasks(id) ON DELETE CASCADE
            );
        ");

        $db->exec("
            CREATE TABLE IF NOT EXISTS task_files (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                task_id INTEGER NOT NULL,
                original_name TEXT NOT NULL,
                stored_name TEXT NOT NULL,
                content_type TEXT NOT NULL,
                size_bytes INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
            );
        ");

        $db->exec("
            CREATE TABLE IF NOT EXISTS task_assignees (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                task_id INTEGER NOT NULL,
                employee_id INTEGER NOT NULL,
                UNIQUE(task_id, employee_id),
                FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
                FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
            );
        ");

        $db->exec("
            CREATE TABLE IF NOT EXISTS task_tags (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                UNIQUE(user_id, name),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
        ");

        $db->exec("
            CREATE TABLE IF NOT EXISTS task_tag_links (
                task_id INTEGER NOT NULL,
                tag_id INTEGER NOT NULL,
                PRIMARY KEY(task_id, tag_id),
                FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
                FOREIGN KEY (tag_id) REFERENCES task_tags(id) ON DELETE CASCADE
            );
        ");

        $db->exec("
            CREATE TABLE IF NOT EXISTS task_label_presets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                color TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
        ");

        $db->exec("
            CREATE TABLE IF NOT EXISTS task_color_presets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                color TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
        ");

        $db->exec("
            CREATE TABLE IF NOT EXISTS boards (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
        ");

        $db->exec("
            CREATE TABLE IF NOT EXISTS board_columns (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                board_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                position INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE
            );
        ");

        $db->exec("
            CREATE TABLE IF NOT EXISTS board_cards (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                column_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                description TEXT NULL,
                position INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (column_id) REFERENCES board_columns(id) ON DELETE CASCADE
            );
        ");

        $db->exec("
            CREATE TABLE IF NOT EXISTS password_reset_tokens (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                token_hash TEXT NOT NULL UNIQUE,
                expires_at TEXT NOT NULL,
                is_active INTEGER NOT NULL DEFAULT 1,
                used_at TEXT NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
        ");

        $db->exec("
            CREATE TABLE IF NOT EXISTS invite_tokens (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                inviter_user_id INTEGER NOT NULL,
                email TEXT NOT NULL,
                full_name TEXT NULL,
                token_hash TEXT NOT NULL UNIQUE,
                expires_at TEXT NOT NULL,
                is_active INTEGER NOT NULL DEFAULT 1,
                used_at TEXT NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (inviter_user_id) REFERENCES users(id) ON DELETE CASCADE
            );
        ");
    }

    private static function migratePostgres(PDO $db): void
    {
        $db->exec(<<<'SQL'
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                email VARCHAR(255) NOT NULL UNIQUE,
                full_name VARCHAR(255) NOT NULL DEFAULT '',
                marketing_consent BOOLEAN NOT NULL DEFAULT FALSE,
                hashed_password TEXT NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
        SQL);

        $db->exec(<<<'SQL'
            CREATE TABLE IF NOT EXISTS departments (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                name VARCHAR(255) NOT NULL,
                is_default BOOLEAN NOT NULL DEFAULT FALSE
            );
        SQL);

        $db->exec(<<<'SQL'
            CREATE TABLE IF NOT EXISTS employees (
                id SERIAL PRIMARY KEY,
                email VARCHAR(255) NOT NULL UNIQUE,
                full_name VARCHAR(255) NOT NULL DEFAULT ''
            );
        SQL);

        $db->exec(<<<'SQL'
            CREATE TABLE IF NOT EXISTS employee_departments (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
                department_id INTEGER NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
                role VARCHAR(20) NOT NULL DEFAULT 'member',
                UNIQUE(user_id, employee_id)
            );
        SQL);

        $db->exec(<<<'SQL'
            CREATE TABLE IF NOT EXISTS projects (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                name VARCHAR(255) NOT NULL,
                is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
                parent_id INTEGER NULL REFERENCES projects(id) ON DELETE CASCADE,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
        SQL);

        $db->exec(<<<'SQL'
            CREATE TABLE IF NOT EXISTS tasks (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                title VARCHAR(255) NOT NULL,
                description TEXT NULL,
                status VARCHAR(32) NOT NULL DEFAULT 'todo',
                priority VARCHAR(32) NOT NULL DEFAULT 'medium',
                due_date TIMESTAMPTZ NULL,
                is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
                is_unread BOOLEAN NOT NULL DEFAULT FALSE,
                section VARCHAR(50) NOT NULL DEFAULT 'tasks',
                color VARCHAR(32) NULL,
                assignee_employee_id INTEGER NULL REFERENCES employees(id) ON DELETE SET NULL,
                project_id INTEGER NULL REFERENCES projects(id) ON DELETE SET NULL,
                parent_task_id INTEGER NULL REFERENCES tasks(id) ON DELETE CASCADE,
                workflow_status VARCHAR(32) NOT NULL DEFAULT 'not_started',
                sort_order INTEGER NOT NULL DEFAULT 0
            );
        SQL);

        $db->exec(<<<'SQL'
            CREATE TABLE IF NOT EXISTS task_files (
                id SERIAL PRIMARY KEY,
                task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
                original_name VARCHAR(1024) NOT NULL,
                stored_name VARCHAR(1024) NOT NULL,
                content_type VARCHAR(255) NOT NULL,
                size_bytes INTEGER NOT NULL DEFAULT 0
            );
        SQL);

        $db->exec(<<<'SQL'
            CREATE TABLE IF NOT EXISTS task_assignees (
                id SERIAL PRIMARY KEY,
                task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
                employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
                UNIQUE(task_id, employee_id)
            );
        SQL);

        $db->exec(<<<'SQL'
            CREATE TABLE IF NOT EXISTS task_tags (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                name VARCHAR(255) NOT NULL,
                UNIQUE(user_id, name)
            );
        SQL);

        $db->exec(<<<'SQL'
            CREATE TABLE IF NOT EXISTS task_tag_links (
                task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
                tag_id INTEGER NOT NULL REFERENCES task_tags(id) ON DELETE CASCADE,
                PRIMARY KEY(task_id, tag_id)
            );
        SQL);

        $db->exec(<<<'SQL'
            CREATE TABLE IF NOT EXISTS task_label_presets (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                name VARCHAR(255) NOT NULL,
                color VARCHAR(64) NOT NULL
            );
        SQL);

        $db->exec(<<<'SQL'
            CREATE TABLE IF NOT EXISTS task_color_presets (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                name VARCHAR(255) NOT NULL,
                color VARCHAR(64) NOT NULL
            );
        SQL);

        $db->exec(<<<'SQL'
            CREATE TABLE IF NOT EXISTS boards (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                name VARCHAR(255) NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
        SQL);

        $db->exec(<<<'SQL'
            CREATE TABLE IF NOT EXISTS board_columns (
                id SERIAL PRIMARY KEY,
                board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
                title VARCHAR(255) NOT NULL,
                position INTEGER NOT NULL DEFAULT 0
            );
        SQL);

        $db->exec(<<<'SQL'
            CREATE TABLE IF NOT EXISTS board_cards (
                id SERIAL PRIMARY KEY,
                column_id INTEGER NOT NULL REFERENCES board_columns(id) ON DELETE CASCADE,
                title VARCHAR(255) NOT NULL,
                description TEXT NULL,
                position INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
        SQL);

        $db->exec(<<<'SQL'
            CREATE TABLE IF NOT EXISTS password_reset_tokens (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                token_hash TEXT NOT NULL UNIQUE,
                expires_at TIMESTAMPTZ NOT NULL,
                is_active BOOLEAN NOT NULL DEFAULT TRUE,
                used_at TIMESTAMPTZ NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
        SQL);

        $db->exec(<<<'SQL'
            CREATE TABLE IF NOT EXISTS invite_tokens (
                id SERIAL PRIMARY KEY,
                inviter_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                email VARCHAR(255) NOT NULL,
                full_name VARCHAR(255) NULL,
                token_hash TEXT NOT NULL UNIQUE,
                expires_at TIMESTAMPTZ NOT NULL,
                is_active BOOLEAN NOT NULL DEFAULT TRUE,
                used_at TIMESTAMPTZ NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
        SQL);
    }
}

