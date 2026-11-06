from contextlib import contextmanager
from datetime import datetime, timezone
import sqlite3
from typing import Iterator
import uuid

from backend.backend.config import settings

DATABASE_PATH = settings.database_path


@contextmanager
def _connection() -> Iterator[sqlite3.Connection]:
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DATABASE_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    try:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS agent_reviews (
                request_id TEXT PRIMARY KEY,
                message TEXT NOT NULL,
                intent TEXT NOT NULL,
                draft_reply TEXT NOT NULL,
                should_escalate INTEGER NOT NULL,
                escalation_reason TEXT,
                status TEXT NOT NULL CHECK (status IN ('pending_review', 'approved', 'rejected')),
                review_reason TEXT,
                created_at TEXT NOT NULL,
                reviewed_at TEXT
            )
            """
        )
        connection.commit()
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def create_review(message: str, intent: str, draft_reply: str, escalation_reason: str) -> dict:
    request_id = uuid.uuid4().hex
    created_at = datetime.now(timezone.utc).isoformat()
    with _connection() as connection:
        connection.execute(
            """
            INSERT INTO agent_reviews (
                request_id, message, intent, draft_reply, should_escalate,
                escalation_reason, status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, 'pending_review', ?)
            """,
            (request_id, message, intent, draft_reply, 1, escalation_reason, created_at),
        )
        row = connection.execute(
            "SELECT * FROM agent_reviews WHERE request_id = ?", (request_id,)
        ).fetchone()
    return dict(row)


def list_pending_reviews() -> list[dict]:
    with _connection() as connection:
        rows = connection.execute(
            "SELECT * FROM agent_reviews WHERE status = 'pending_review' ORDER BY created_at"
        ).fetchall()
    return [dict(row) for row in rows]


def review_request(request_id: str, decision: str, reason: str | None) -> dict | None:
    reviewed_at = datetime.now(timezone.utc).isoformat()
    with _connection() as connection:
        connection.execute("BEGIN IMMEDIATE")
        row = connection.execute(
            "SELECT * FROM agent_reviews WHERE request_id = ?", (request_id,)
        ).fetchone()
        if row is None:
            return None
        if row["status"] == "pending_review":
            connection.execute(
                """
                UPDATE agent_reviews
                SET status = ?, review_reason = ?, reviewed_at = ?
                WHERE request_id = ? AND status = 'pending_review'
                """,
                (decision, reason, reviewed_at, request_id),
            )
            row = connection.execute(
                "SELECT * FROM agent_reviews WHERE request_id = ?", (request_id,)
            ).fetchone()
    return dict(row)