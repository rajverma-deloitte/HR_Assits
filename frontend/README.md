# HR Assist Frontend

React employee portal and HR administration workspace. Employees can ask HR,
view their own linked employee profile, and review their request history. HR
administrators can search employee profiles, link accounts, and review sensitive
HR requests.

Follow-up requests include up to 12 recent employee/assistant messages (4,000
characters per message). New Chat resets the conversation context.

## Run

```powershell
npm.cmd install
npm.cmd run dev -- --host 127.0.0.1 --port 5173
```

The HR chat calls the backend at `http://127.0.0.1:8000/api/v1`. Start the
FastAPI service separately for real AI responses. The frontend development
port can also be configured with `PORT`.

## Accounts and saved requests

Employees can create an account from the sign-in page; passwords must be at
least 12 characters. HR administrator accounts are created on backend startup from
`ADMIN_EMAIL` and `ADMIN_PASSWORD` environment variables (the administrator
password must also be at least 12 characters). There is no public administrator
registration. Copy `backend/backend/.env.example` to `backend/backend/.env` and
set the administrator credentials there. `OPENROUTER_API_KEY` can be set in
that file or the existing `agent/.env`; environment variables override both.
Do not commit either `.env` file. Install backend dependencies in the agent
virtual environment from the project root.

Sign-in issues an expiring 12-hour bearer session. Employee HR requests and
answers are saved in SQLite at `backend/backend/data/reviews.sqlite3` by default.
Employees can see their own requests in **My HR Requests**. Employee profiles
are stored in PostgreSQL with pgvector. HR administrators link an employee
account in **HR Admin > Employee Directory**; employees can only retrieve their
own linked profile. Set `DATABASE_PATH` to use a different SQLite file and
`VITE_API_URL` to point the frontend at a different API base URL.

Run the backend from the project root:

```powershell
.\agent\.venv\Scripts\python.exe -m pip install -r .\backend\requirements.txt
.\agent\.venv\Scripts\python.exe -m uvicorn backend.backend.main:app --reload --host 127.0.0.1 --port 8001

```

Run backend tests from the project root with
`.\backend\.venv\Scripts\python.exe -m pytest .\backend\tests -q`.

## HR Escalation

When the backend returns `ESCALATE`, the employee can choose **Contact HR**.
Sensitive payroll, workplace relations, accommodation, medical, legal, or safety
requests are flagged for specialist review. Employee profile responses come from
verified data and never rely on model-generated facts. General HR answers note
when approved company policy material is unavailable.

The HR case workspace is a local demonstration queue; request history and
employee profile links are persisted by the backend.

## Verification

The employee case workspace uses seeded demonstration cases. Employee profile
search and request history use the backend.

```powershell
npm test
npm run build
```

Tests mock the backend; no running backend or external services are required.