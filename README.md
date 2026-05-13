Ticklt — таск‑менеджер (PHP + React)

Проект: фронтенд на React + Vite (`frontend_src/`) и бэкенд на чистом PHP 8.1+ без фреймворков (`php_backend/`).
Бэкенд работает через PDO и поддерживает SQLite и Postgres.

## Возможности
- Канбан‑доски (boards/columns/cards)
- Задачи, проекты, отделы и сотрудники
- Теги, пресеты цветов/лейблов, вложения к задачам
- Аутентификация, инвайты, сброс пароля

## Требования
- PHP 8.1+
  - для SQLite: `pdo_sqlite`
  - для Postgres: `pdo_pgsql` + `pgsql`
- Node.js 18+ (для фронтенда)
- Postgres (если используешь `DATABASE_URL` с postgres)

## Быстрый старт

### 1) Настрой `.env`
Смотри `.env.example`. Ключевые переменные:

```env
DATABASE_URL=postgresql://user:pass@127.0.0.1:5432/task_db
SECRET_KEY=change_me
RESET_TOKEN_SECRET=change_me_reset
DEBUG=true
CORS_ORIGIN=http://localhost:5173
APP_BASE_URL=http://127.0.0.1:8000
```

`DATABASE_URL` поддерживает:
- Postgres: `postgres://...`, `postgresql://...`, а также варианты вида `postgresql+asyncpg://...` (префикс после `+` игнорируется)
- SQLite: `sqlite:///./path/to.db` или `sqlite:./path/to.db`

### 2) Запусти бэкенд (PHP)
Windows (рекомендуется — включает расширения Postgres через локальный ini):

```powershell
.\scripts\start-php.ps1 -ServerHost 127.0.0.1 -ServerPort 8000
```

Либо напрямую:

```bash
php -S 127.0.0.1:8000 -t php_backend/public
```

### 3) Запусти фронтенд

```bash
cd frontend_src
npm install
npm run dev
```

По умолчанию: `http://localhost:5173`.

## База данных
Схема создаётся автоматически при старте бэкенда (см. `php_backend/src/Db.php`).
Основные таблицы (Postgres/SQLite): `users`, `projects`, `tasks`, `boards`, `employees`, `departments`, теги, вложения, токены.

## Скрипты обслуживания

### Бэкап БД
`scripts/backup-db.ps1` читает `DATABASE_URL` из `.env` и делает бэкап:
- SQLite: копирование файла
- Postgres: `pg_dump` (по умолчанию два формата — `.sql` и `.dump`)

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\backup-db.ps1 -Format both
```

### Очистка “лишних” таблиц в Postgres
`scripts/cleanup-db.ps1` удаляет таблицы из `public`, которых нет в текущей схеме `php_backend/src/Db.php`.

Dry‑run:
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\cleanup-db.ps1 -DryRun
```

Применить:
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\cleanup-db.ps1
```

## Структура репозитория
```text
.
├── frontend_src/        # React + Vite
├── php_backend/         # PHP API
├── scripts/             # утилиты (старт/бэкап/очистка)
├── backups/             # дампы БД (локально)
├── .env.example
└── README.md
```
