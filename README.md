# SupportMind - Agent Pipeline

Customer support application with a React/Vite frontend, a FastAPI backend,
role-based sign-in, and SQLite storage for customer requests and responses.

AI chat follow-ups include up to 12 recent conversation messages, with each
history message limited to 4,000 characters. The assistant uses these turns to
continue the issue without repeating greetings, apologies, or requests for
details already supplied. **New Chat** clears this context. This guidance
influences AI responses; it is not a fixed-text filter.

## Prerequisites

- Python with `pip` and virtual environment support.
- Node.js compatible with Vite 8 (Node.js 22.12 or newer is recommended).
- An OpenRouter API key for AI responses.

Run the commands below in PowerShell from the `Agent_Pipeline` project folder.
Use two separate terminals: one for the backend and one for the frontend.

## One-time setup

### Backend dependencies

If `agent\.venv` does not already exist, create it:

```powershell
python -m venv .\agent\.venv
```

Install the backend dependencies:

```powershell
.\agent\.venv\Scripts\python.exe -m pip install -r .\backend\requirements.txt
```

### Environment configuration

If `backend\backend\.env` does not exist, copy the example without overwriting
an existing configuration:

```powershell
if (-not (Test-Path .\backend\backend\.env)) {
    Copy-Item .\backend\backend\.env.example .\backend\backend\.env
}
```

Edit `backend\backend\.env` and set your own values:

```dotenv
OPENROUTER_API_KEY=replace_with_your_actual_api_key
OPENROUTER_MODEL=openai/gpt-4o
ADMIN_NAME=Support Administrator
ADMIN_EMAIL=your-admin-email@example.com
ADMIN_PASSWORD=replace_with_a_unique_password_at_least_12_characters
```

The backend also reads the existing `agent\.env`. Values in
`backend\backend\.env` take precedence over `agent\.env`; operating-system
environment variables override both. Remove unused placeholder values.
Never commit either environment file or share your credentials.

### Frontend dependencies

```powershell
Set-Location .\frontend
npm.cmd install
```

## Run the backend (terminal 1)

From the project root:

```powershell
.\agent\.venv\Scripts\python.exe -m uvicorn backend.backend.main:app --reload --host 127.0.0.1 --port 8000
```

- API base URL: <http://127.0.0.1:8000/api/v1>
- Health check: <http://127.0.0.1:8000/api/v1/health/>
- API documentation: <http://127.0.0.1:8000/docs>

The first AI request may download the sentence embedding model and take longer.
Historical retrieval uses the existing index and metadata under
[data/processed/faiss_index](./data/processed/faiss_index).

## Run the frontend (terminal 2)

From the project root:

```powershell
Set-Location .\frontend
npm.cmd run dev -- --host 127.0.0.1 --port 5173
```

Open <http://127.0.0.1:5173> in your browser. Keep both terminals running.
Press `Ctrl+C` in each terminal to stop its server.

The frontend uses `http://127.0.0.1:8000/api/v1` by default. To use a different
backend URL, set `VITE_API_URL` before starting the frontend:

```powershell
$env:VITE_API_URL = "http://127.0.0.1:8000/api/v1"
npm.cmd run dev -- --host 127.0.0.1 --port 5173
```

## Sign in

- **Customer:** select **Create a customer account** on the sign-in page.
- **Administrator:** use the `ADMIN_EMAIL` and `ADMIN_PASSWORD` you configured.
  The backend creates the admin account on startup; there is no default password.
- Restart the backend after editing environment files. Development reload may
  not notice environment-file changes.
- Changing `ADMIN_PASSWORD` does not reset an existing admin account's password.
  These settings provision the account only when it does not already exist.

## Database

SQLite is created automatically at
`backend\backend\data\reviews.sqlite3`; no separate database server is needed.
Customer requests and responses appear in **My Tickets**, while administrators
can view aggregate metrics and recent requests on the dashboard.

Set `DATABASE_PATH` in the backend environment to use a different SQLite file.
Back up the database before changing or deleting it.

## Tests and frontend build

Frontend commands, from `frontend`:

```powershell
npm.cmd test
npm.cmd run build
```

Backend tests, from the project root using the existing test environment:

```powershell
.\backend\.venv\Scripts\python.exe -m pytest .\backend\tests -q
```

Backend tests mock external AI calls and use temporary databases.
The frontend build is written to `frontend\dist`. These startup commands are
for local development, not a production deployment.

## Troubleshooting

| Problem | Action |
| --- | --- |
| Admin login fails after editing the environment | Restart the backend so startup provisions the account. Confirm the password has at least 12 characters. |
| HTTP 503: assistant is not configured | Set a valid `OPENROUTER_API_KEY` and restart the backend. |
| HTTP 502 from the assistant | Check the backend terminal for the failed request ID and exception. Verify dependencies, AI credentials, connectivity, and retrieval model/index availability. |
| PowerShell blocks `npm.ps1` | Use `npm.cmd`, as shown above; no execution-policy change is needed. |
| Port 8000 or 5173 is occupied | Stop your previous application instance or use another port and update the frontend API URL/backend CORS configuration accordingly. |

For frontend-specific behavior and current demo limitations, see
[frontend/README.md](./frontend/README.md).
