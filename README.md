# HR Assist - Employee Services Agent

Employee services application with a React/Vite frontend, a FastAPI backend,
role-based sign-in, SQLite storage for HR requests, and PostgreSQL/pgvector
search over employee profiles.

HR chat follow-ups include up to 12 recent conversation messages, with each
history message limited to 4,000 characters. The assistant uses these turns to
continue the request without repeating greetings or asking for details already
provided. **New Chat** clears this context. Employee profile answers come from
the verified profile store; general HR guidance is not a substitute for
company-specific policy advice.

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
ADMIN_NAME=HR Administrator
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
## Run the database server
& "C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe" start -D "C:\PostgreSQL\data" -l "C:\PostgreSQL\data\server.log"


- API base URL: <http://127.0.0.1:8000/api/v1>
- Health check: <http://127.0.0.1:8000/api/v1/health/>
- API documentation: <http://127.0.0.1:8000/docs>

HR chat uses the configured OpenRouter model. Employee profile lookup uses the
PostgreSQL employee index described below.

## Employee profiles

Employee search uses PostgreSQL with the `pgvector` extension. Set
`EMPLOYEE_DATABASE_URL` in `backend\backend\.env` to a PostgreSQL database
where the configured database user can create the `vector` extension, or have
an administrator enable it first:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

Install the updated dependencies and initialize the employee profile table:

```powershell
.\agent\.venv\Scripts\python.exe -m pip install -r .\backend\requirements.txt
.\agent\.venv\Scripts\python.exe -m agent.retrieval.employee_search init-db
```

Import or update profiles from the seven employee CSVs. The HNSW vector index
is built after the initial bulk load. Re-running `ingest` updates existing
employee codes and only recomputes embeddings when the search document changes.
Use `--replace` only when you intend to delete the existing employee profile
rows before importing:

```powershell
.\agent\.venv\Scripts\python.exe -m agent.retrieval.employee_search ingest
```

Exact employee-code lookups use PostgreSQL's primary-key index; other queries
use pgvector similarity search:

```powershell
.\agent\.venv\Scripts\python.exe -m agent.retrieval.employee_search fetch ASQ00002
.\agent\.venv\Scripts\python.exe -m agent.retrieval.employee_search search "Python cloud engineer in Seattle" --top-k 5
```

Employee-code questions first match known profile fields directly. When no field
matches, a small in-memory FAISS index compares the question with field descriptions
using the same sentence-transformer model. Low-confidence matches request clarification.
For employee-code questions, this field index selects a field only from the
already-authorized employee profile. The model may need to be downloaded on first use.

HR administrators have a dashboard and an agent chat for HR questions and
employee-code lookups. Employee accounts have an agent chat and a My Details
view, and can access only their own profile. An account is matched to its
employee profile when the account email equals the employee's official email.
Links created earlier through the `POST /api/v1/admin/employees/link` API still apply.

Admin chat can list employees using exact PostgreSQL filters for total experience,
or primary skill and total experience, for example: "Show 5 employees with
experience more than 5 years." Each profile has one primary skill, so multiple
primary skills are matched as alternatives. Exact results are limited to 50.

For other recognizable employee searches, the configured model can interpret
the question as a validated plan using supported profile fields, exact comparisons,
and counts. The application validates the plan and uses parameterized SQL; the
model never executes SQL. Ambiguous or unsupported conditions require clarification.

For qualitative employee searches, admin chat builds an in-memory FAISS
index from the PostgreSQL profile-document embeddings and passes up to 10 similar
profiles to the configured OpenRouter model. These matches are approximate and
not exhaustive. Counts and numeric filters cannot be reliably answered from
similarity search and require a supported exact query. FAISS is admin-only and
does not replace PostgreSQL.

Relevant API routes:

- `POST /api/v1/admin/employees/search` searches employee profiles.
- `POST /api/v1/admin/employees/agent` retrieves any employee profile by code for HR admins.
- `POST /api/v1/admin/chat` answers HR questions and employee-code lookups for HR admins.
- `POST /api/v1/admin/employees/link` links an employee account to a verified employee code.
- `GET /api/v1/employee/me` returns the signed-in employee's linked profile.
- `POST /api/v1/employee/query` sends an HR question to the agent.

## Company knowledge base

Questions that are not about an employee profile are answered only from documents in
`data\raw\knowledge` (`.md` or `.txt`). Each `##` section is embedded and stored in the
`knowledge_chunks` table of the PostgreSQL database. When no section is similar enough
to the question, the assistant replies that it could not find the answer instead of
guessing. Answers end with the source document title. If the language model is
unavailable, the matching section is quoted word for word.

Index the documents after adding or changing them:

```powershell
.\agent\.venv\Scripts\python.exe -m agent.retrieval.knowledge_base ingest
```

Check which sections a question matches, with similarity scores:

```powershell
.\agent\.venv\Scripts\python.exe -m agent.retrieval.knowledge_base search "Which department handles DevSecOps?"
```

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

- **Employee:** select **Create account** on the sign-in page using your official employee email.
- **Administrator:** use the `ADMIN_EMAIL` and `ADMIN_PASSWORD` you configured.
  The backend creates the admin account on startup; there is no default password.
- Restart the backend after editing environment files. Development reload may
  not notice environment-file changes.
- Changing `ADMIN_PASSWORD` does not reset an existing admin account's password.
  These settings provision the account only when it does not already exist.

## Database

SQLite is created automatically at
`backend\backend\data\reviews.sqlite3`; no separate database server is needed
for sign-in or HR request history. Employee profiles and semantic search are
stored in the configured PostgreSQL database.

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
| HTTP 503: HR assistant is not configured | Set a valid `OPENROUTER_API_KEY` and restart the backend. |
| HTTP 502 from the HR assistant | Check the backend terminal for the failed request ID and exception. Verify dependencies, AI credentials, and connectivity. |
| PowerShell blocks `npm.ps1` | Use `npm.cmd`, as shown above; no execution-policy change is needed. |
| Port 8000 or 5173 is occupied | Stop your previous application instance or use another port and update the frontend API URL/backend CORS configuration accordingly. |

For frontend-specific behavior and current demo limitations, see
[frontend/README.md](./frontend/README.md).
