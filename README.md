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
