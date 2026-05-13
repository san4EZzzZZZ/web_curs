Ticklt PHP Backend (dev)

Параллельная реализация бэкенда на PHP без фреймворков: чистый PHP 8.1+ + PDO (SQLite) + JWT (HS256).
Цель — повторить существующие эндпоинты FastAPI, чтобы фронтенд можно было не менять.

## Требования
- PHP 8.1+ (ext-pdo, ext-pdo_sqlite, ext-json, ext-openssl, ext-zlib)

## Запуск
Из корня репозитория:

```bash
php -S 127.0.0.1:8001 -t php_backend/public
```

API будет доступно на `http://127.0.0.1:8001`.

## Конфиг
Используются переменные из корневого `.env` (если есть):
- `DATABASE_URL` (поддерживается `sqlite:///./dev.db` или `sqlite:./dev.db`)
- `SECRET_KEY` (подпись JWT)
- `RESET_TOKEN_SECRET` (хэш reset/invite токенов)
- `DEBUG` (true/false)

Если `DATABASE_URL` не задан, используется `php_backend/dev.db`.

