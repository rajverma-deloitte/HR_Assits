from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
from pathlib import Path
import secrets
import sqlite3
from typing import Iterator
import uuid

from backend.backend.config import settings


SESSION_HOURS = 12
PASSWORD_ITERATIONS = 310_000


@contextmanager
def connection() -> Iterator[sqlite3.Connection]:
    database_path: Path = settings.database_path
    database_path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(database_path, timeout=10)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def initialize_database() -> None:
    with connection() as db:
        db.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                name TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL CHECK (role IN ('customer', 'admin')),
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS auth_sessions (
                token_hash TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                expires_at TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_auth_sessions_expiry ON auth_sessions(expires_at);
            CREATE TABLE IF NOT EXISTS employee_account_links (
                user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
                employee_code TEXT NOT NULL UNIQUE,
                linked_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS customer_queries (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                query TEXT NOT NULL,
                response TEXT,
                intent TEXT,
                escalation_reason TEXT,
                status TEXT NOT NULL CHECK (status IN ('processing', 'answered', 'failed')),
                created_at TEXT NOT NULL,
                completed_at TEXT
            );
            CREATE INDEX IF NOT EXISTS idx_customer_queries_created ON customer_queries(created_at);
            CREATE INDEX IF NOT EXISTS idx_customer_queries_user ON customer_queries(user_id, created_at);
            CREATE TABLE IF NOT EXISTS escalation_cases (
                query_id TEXT PRIMARY KEY REFERENCES customer_queries(id) ON DELETE CASCADE,
                status TEXT NOT NULL CHECK (status IN ('in_progress', 'resolved')),
                assigned_admin_id TEXT REFERENCES users(id) ON DELETE SET NULL,
                assigned_at TEXT NOT NULL,
                resolved_at TEXT
            );
            CREATE TABLE IF NOT EXISTS case_messages (
                id TEXT PRIMARY KEY,
                query_id TEXT NOT NULL REFERENCES customer_queries(id) ON DELETE CASCADE,
                author_id TEXT REFERENCES users(id) ON DELETE SET NULL,
                author_role TEXT NOT NULL DEFAULT 'hr' CHECK (author_role IN ('hr', 'employee')),
                body TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_case_messages_query ON case_messages(query_id, created_at);
            """
        )
        # Databases created before employee replies existed lack author_role; add it in place.
        case_message_columns = {row["name"] for row in db.execute("PRAGMA table_info(case_messages)")}
        if "author_role" not in case_message_columns:
            db.execute(
                "ALTER TABLE case_messages ADD COLUMN author_role TEXT NOT NULL DEFAULT 'hr' "
                "CHECK (author_role IN ('hr', 'employee'))"
            )
        db.execute("DELETE FROM auth_sessions WHERE expires_at <= ?", (utc_now(),))


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _password_hash(password: str) -> str:
    salt = secrets.token_bytes(16)
    derived = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, PASSWORD_ITERATIONS
    )
    return f"{PASSWORD_ITERATIONS}${salt.hex()}${derived.hex()}"


def _verify_password(password: str, stored_hash: str) -> bool:
    try:
        iterations, salt_hex, expected_hex = stored_hash.split("$")
        derived = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), bytes.fromhex(salt_hex), int(iterations)
        )
        return hmac.compare_digest(derived.hex(), expected_hex)
    except (ValueError, TypeError):
        return False


def _public_user(row: sqlite3.Row) -> dict:
    return {"id": row["id"], "email": row["email"], "name": row["name"], "role": row["role"]}


def create_user(email: str, name: str, password: str, role: str = "customer") -> dict:
    user_id = uuid.uuid4().hex
    with connection() as db:
        db.execute(
            "INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (user_id, email.strip().lower(), name.strip(), _password_hash(password), role, utc_now()),
        )
        row = db.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return _public_user(row)


def bootstrap_admin(email: str | None, password: str | None, name: str) -> None:
    if not email and not password:
        return
    if not email or not password:
        raise RuntimeError("Both ADMIN_EMAIL and ADMIN_PASSWORD must be configured to bootstrap an administrator.")
    if len(password) < 12:
        raise RuntimeError("ADMIN_PASSWORD must contain at least 12 characters.")
    normalized_email = email.strip().lower()
    with connection() as db:
        existing = db.execute("SELECT role FROM users WHERE email = ?", (normalized_email,)).fetchone()
        if existing:
            if existing["role"] != "admin":
                raise RuntimeError("Configured administrator email already belongs to a non-admin account.")
            return
        db.execute(
            "INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, 'admin', ?)",
            (uuid.uuid4().hex, normalized_email, name.strip(), _password_hash(password), utc_now()),
        )


def authenticate(email: str, password: str) -> dict | None:
    with connection() as db:
        row = db.execute("SELECT * FROM users WHERE email = ?", (email.strip().lower(),)).fetchone()
    if row is None or not _verify_password(password, row["password_hash"]):
        return None
    return _public_user(row)


def create_session(user_id: str) -> tuple[str, str]:
    token = secrets.token_urlsafe(32)
    expires_at = (datetime.now(timezone.utc) + timedelta(hours=SESSION_HOURS)).isoformat()
    with connection() as db:
        db.execute(
            "INSERT INTO auth_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
            (hashlib.sha256(token.encode()).hexdigest(), user_id, expires_at, utc_now()),
        )
    return token, expires_at


def get_session_user(token: str) -> dict | None:
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    with connection() as db:
        row = db.execute(
            """
            SELECT users.* FROM auth_sessions
            JOIN users ON users.id = auth_sessions.user_id
            WHERE auth_sessions.token_hash = ? AND auth_sessions.expires_at > ?
            """,
            (token_hash, utc_now()),
        ).fetchone()
    return _public_user(row) if row else None


def get_linked_employee_code(user_id: str) -> str | None:
    with connection() as db:
        row = db.execute(
            "SELECT employee_code FROM employee_account_links WHERE user_id = ?",
            (user_id,),
        ).fetchone()
    return row["employee_code"] if row else None


def link_employee_account(user_email: str, employee_code: str) -> None:
    normalized_email = user_email.strip().lower()
    normalized_code = employee_code.strip().upper()
    if not normalized_email or not normalized_code:
        raise ValueError("User email and employee code are required.")

    with connection() as db:
        user = db.execute(
            "SELECT id, role FROM users WHERE email = ?",
            (normalized_email,),
        ).fetchone()
        if user is None:
            raise LookupError("No account exists for that email.")
        if user["role"] != "customer":
            raise ValueError("Only customer accounts can be linked to employee profiles.")

        existing_owner = db.execute(
            "SELECT user_id FROM employee_account_links WHERE employee_code = ?",
            (normalized_code,),
        ).fetchone()
        if existing_owner and existing_owner["user_id"] != user["id"]:
            raise ValueError("That employee profile is already linked to another account.")

        db.execute(
            """
            INSERT INTO employee_account_links (user_id, employee_code, linked_at)
            VALUES (?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
                employee_code = excluded.employee_code,
                linked_at = excluded.linked_at
            """,
            (user["id"], normalized_code, utc_now()),
        )


def revoke_session(token: str) -> None:
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    with connection() as db:
        db.execute("DELETE FROM auth_sessions WHERE token_hash = ?", (token_hash,))


def create_customer_query(user_id: str, query: str) -> str:
    query_id = uuid.uuid4().hex
    with connection() as db:
        db.execute(
            "INSERT INTO customer_queries (id, user_id, query, status, created_at) VALUES (?, ?, ?, 'processing', ?)",
            (query_id, user_id, query, utc_now()),
        )
    return query_id


def complete_customer_query(
    query_id: str, response: str, intent: str, escalation_reason: str | None
) -> None:
    with connection() as db:
        db.execute(
            """
            UPDATE customer_queries
            SET response = ?, intent = ?, escalation_reason = ?, status = 'answered', completed_at = ?
            WHERE id = ?
            """,
            (response, intent, escalation_reason, utc_now(), query_id),
        )


def fail_customer_query(query_id: str) -> None:
    with connection() as db:
        db.execute(
            "UPDATE customer_queries SET status = 'failed', completed_at = ? WHERE id = ?",
            (utc_now(), query_id),
        )


def list_customer_queries(user_id: str) -> list[dict]:
    with connection() as db:
        rows = db.execute(
            """
            SELECT id, query, response, intent, escalation_reason, status, created_at, completed_at
            FROM customer_queries WHERE user_id = ? ORDER BY created_at DESC LIMIT 100
            """,
            (user_id,),
        ).fetchall()
    return [dict(row) for row in rows]


def dashboard_data() -> dict:
    with connection() as db:
        totals = db.execute(
            """
            SELECT COUNT(*) AS total,
                   SUM(CASE WHEN status = 'answered' THEN 1 ELSE 0 END) AS answered,
                   SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed,
                   SUM(CASE WHEN escalation_reason IS NOT NULL AND escalation_reason != '' THEN 1 ELSE 0 END) AS escalated,
                   SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS last_7_days
            FROM customer_queries
            """,
            ((datetime.now(timezone.utc) - timedelta(days=7)).isoformat(),),
        ).fetchone()
        recent = db.execute(
            """
            SELECT customer_queries.id, users.name AS employee_name, users.email,
                   customer_queries.query, customer_queries.intent, customer_queries.status,
                   customer_queries.escalation_reason, customer_queries.created_at
            FROM customer_queries JOIN users ON users.id = customer_queries.user_id
            ORDER BY customer_queries.created_at DESC LIMIT 10
            """
        ).fetchall()
        intents = db.execute(
            """
            SELECT COALESCE(intent, 'Unclassified') AS intent, COUNT(*) AS count
            FROM customer_queries GROUP BY intent ORDER BY count DESC LIMIT 6
            """
        ).fetchall()
    return {
        "metrics": {key: int(totals[key] or 0) for key in ("total", "answered", "failed", "escalated", "last_7_days")},
        "recent": [dict(row) for row in recent],
        "intents": [dict(row) for row in intents],
    }
