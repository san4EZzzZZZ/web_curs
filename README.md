Ticklt — Умный таск-менеджер

Крутой, практичный и готовый к разработке таск‑менеджер с бэкендом на FastAPI и фронтендом на React + Vite. Проект ориентирован на управление досками, задачами, проектами и сотрудниками в корпоративной среде.

**Ключевая идея:** быстрый старт для разработки: чистая архитектура, разделение API/Frontend и готовые модели для boards, tasks, projects, employees и departments.

**Особенности:**
- Канбан-доски с карточками и колонками
- Задачи с метаданными, тегами и прикреплёнными файлами
- Проекты и отделы, учёт сотрудников и распределение задач
- Аутентификация, приглашения и сброс пароля
- REST API (версияed under /api/v1) + автодокументация

**Технологии**
- Backend: Python, FastAPI, SQLAlchemy (модели в models/)
- Frontend: React + Vite (папка frontend_src/)
- Хранилище файлов: storage/task_files/

**Быстрый старт (для разработки)**

Требования:
- Python 3.10+
- Node.js 16+

1) Настройка бэкенда

```bash
python -m venv .venv
# Windows
.venv\Scripts\activate
# Unix
source .venv/bin/activate
pip install -r requirements.txt
```

Создайте файл окружения .env (пример переменных):

```
DATABASE_URL=sqlite+aiosqlite:///./dev.db
SECRET_KEY=your-secret-key
DEBUG=True
```

Запуск серверной части (разработка):

```bash
python -m uvicorn app.main:app --reload
```

После старта API будет доступен на http://127.0.0.1:8000 и автодокументация на http://127.0.0.1:8000/docs.

2) Настройка фронтенда

```bash
cd frontend_src
npm install
npm run dev
```

Фронтенд по умолчанию поднимется на http://localhost:5173 (конфиг Vite).

Сборка фронтенда в папку, которую раздаёт backend (`app/frontend/`):

```bash
cd frontend_src
npm run build
```

**Структура репозитория (кратко)**
- app/ — точка входа и API (маршруты в app/api/v1/)
- models/ — SQLAlchemy модели
- schemas/ — Pydantic схемы для запросов/ответов
- services/ — бизнес‑логика
- db/ — подключение к БД
- frontend_src/ — исходники React + Vite
- mobile/ — мобильное приложение (React Native / Expo)

**Советы разработчику**
- Добавьте requirements.txt или pyproject.toml для удобной установки зависимостей.
- Если используете Postgres — обновите DATABASE_URL и выполните миграции (Alembic можно добавить быстро).
- Для локальной отладки используйте SQLite (уже поддержано через простую строку подключения).

**Contributing**
Открыты PR и issues. Перед PR убедитесь, что новые зависимости добавлены в requirements.txt и код форматирован.

**License & Contact**
Используйте подходящую лицензию для вашего проекта. Вопросы и предложения — создавайте issue или пишите в репо.

# Task Management System (FastAPI + React)

## Project Tree

```text
.
├── app
│   ├── api
│   │   ├── deps.py
│   │   └── v1
│   │       ├── endpoints
│   │       │   ├── auth.py
│   │       │   └── tasks.py
│   │       └── router.py
│   ├── core
│   │   ├── config.py
│   │   └── security.py
│   ├── db
│   │   └── database.py
│   ├── frontend
│   │   ├── assets
│   │   └── index.html
│   ├── models
│   │   ├── task.py
│   │   └── user.py
│   ├── schemas
│   │   ├── auth.py
│   │   └── task.py
│   ├── services
│   │   ├── auth_service.py
│   │   └── task_service.py
│   └── main.py
├── frontend_src
│   ├── src
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── package.json
│   └── vite.config.js
└── README.md
```

## Auth API

- `POST /auth/register` -> creates user + returns JWT
- `POST /auth/login` -> validates credentials + returns JWT

## Frontend

- Separate pages without reloads (SPA routing):
  - `/login`
  - `/register`
  - `/tasks`
- Build frontend:
  - `cd frontend_src`
  - `npm install`
  - `npm run build`

## Run Backend

- `python -m uvicorn app.main:app --reload`

Если у вас нет Postgres, используйте SQLite:
- в `.env` выставьте `DATABASE_URL=sqlite+aiosqlite:///./dev.db`

## Mobile (React Native / Expo)

Мобильное приложение лежит в `mobile/` и использует существующий API (`/auth/*`, `/tasks/*`). Перенос интерфейса на нативные экраны делается поэтапно (сначала Auth + базовые Tasks).

### Запуск

1) Запустите backend:

```bash
cd frontend_src
npm install
npm run build
cd ..

python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

2) Запуск mobile:

```bash
cd mobile
npm install

# Укажите адрес API, доступный с устройства/эмулятора
# Примеры:
# - Android Emulator: http://10.0.2.2:8000
# - iOS Simulator:    http://localhost:8000
# - Реальный телефон: http://<IP-вашего-ПК-в-сети>:8000
$env:EXPO_PUBLIC_API_BASE_URL="http://10.0.2.2:8000"

npm start
```

После запуска доступны экраны: Login / Register / Tasks (список, создание, отметка done, удаление).
