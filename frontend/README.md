# SupportMind Frontend

React customer portal and agent workspace sharing a live support conversation.
The customer header uses centered desktop navigation, a highlighted customer
profile, and an accessible mobile menu without promotional banners or redundant
account details.
Customer messages use compact chat bubbles with restrained corners and
right-aligned timestamps while preserving message line breaks.

Follow-up AI requests include up to 12 recent customer/assistant messages
(4,000 characters per message). The backend passes these turns to the model
with guidance to avoid repeating greetings, apologies, and answered questions.
New Chat resets the conversation context.

## Run

```powershell
npm.cmd install
npm.cmd run dev -- --port 5173
```

The customer chat calls the support backend at `http://127.0.0.1:8000/api/v1`.
Start the existing FastAPI service separately for real AI responses. The frontend
development port can also be configured with `PORT`.

## Accounts and saved requests

Customers can create an account from the sign-in page; passwords must be at
least 12 characters. Administrator accounts are created on backend startup from
`ADMIN_EMAIL` and `ADMIN_PASSWORD` environment variables (the administrator
password must also be at least 12 characters). There is no public administrator
registration. Copy `backend/backend/.env.example` to `backend/backend/.env` and
set the administrator credentials there. `OPENROUTER_API_KEY` can be set in
that file or the existing `agent/.env`; environment variables override both.
Do not commit either `.env` file. Install backend dependencies in the agent
virtual environment from the project root. The first AI request
may download the sentence embedding model used by historical retrieval.

Sign-in issues an expiring 12-hour bearer session. Customer queries and their
answers are saved in SQLite at `backend/backend/data/reviews.sqlite3` by
default; the customer can see their own saved requests in **My Tickets**, while
administrators see aggregate activity and recent requests in the dashboard.
Set `DATABASE_PATH` to use a different SQLite file and `VITE_API_URL` to point
the frontend at a different API base URL.

Run the backend from the project root:

```powershell
.\agent\.venv\Scripts\python.exe -m pip install -r .\backend\requirements.txt
.\agent\.venv\Scripts\python.exe -m uvicorn backend.backend.main:app --reload --host 127.0.0.1 --port 8000
```

Run backend tests from the project root with
`.\backend\.venv\Scripts\python.exe -m pytest .\backend\tests -q`.

## Human Handoff

When the backend returns `ESCALATE`, the customer can choose **Contact human
agent**. This queues John Doe's live case, `LIVE-001`, with the conversation and
backend reason. Switch to **Admin Portal**, then **Agent Workspace** to select
John and **Take case**. Agent replies appear when returning to the customer chat.
Once an agent takes the case, the customer can send follow-up messages in the
same chat. These appear in the Agent Workspace without calling the AI backend.
The customer input remains disabled while waiting for assignment.
**Continue with AI** does not queue a human case.

Agent replies use a plain-text, left-to-right textarea so typing preserves the
cursor position. Improve draft updates the text, and Send reply clears it.
The Agent Workspace header keeps titles, queue counts, and action labels on one
line; whole groups move to a new row on smaller screens.

The live case is shared in memory across portal switches in the same browser
session. Reloads and separate browser tabs do not persist or share this case.
New Chat resets the live case and is unavailable while a handoff is pending or
an agent is handling it.

## Verification

Conversation Review uses stacked list, transcript, and analysis sections with
compact controls and expandable supporting details. Case selection, review
actions, drafts, and responses are local demo state; they are not persisted or
sent to the support backend. Portal controls occupy a separate row on this page
so they do not cover the response editor.

```powershell
npm test
npm run build
```

Tests mock the backend; no running backend or external services are required.
The handoff regression covers the customer transcript, claiming the correct
live case, agent replies, and declining human support.