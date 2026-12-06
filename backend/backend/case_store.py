"""Persistence for escalated employee requests that HR administrators handle.

A request is an escalated case when its ``customer_queries.escalation_reason`` is set.
Cases without an ``escalation_cases`` row are open; taking a case creates that row.
HR and the employee exchange messages on the case until HR resolves it.
"""

import sqlite3
import uuid

from backend.backend.auth_store import connection, utc_now


CASE_STATUSES = ("open", "in_progress", "resolved")


class CaseNotFoundError(LookupError):
    pass


class CaseStateError(ValueError):
    pass


_CASE_SELECT = """
    SELECT q.id, q.user_id, q.query, q.response AS ai_response, q.intent, q.escalation_reason, q.created_at,
           u.name AS employee_name, u.email AS employee_email,
           COALESCE(c.status, 'open') AS case_status,
           c.assigned_admin_id, a.name AS assigned_admin_name, c.assigned_at, c.resolved_at,
           (SELECT COUNT(*) FROM case_messages m WHERE m.query_id = q.id) AS message_count,
           (SELECT MAX(m.created_at) FROM case_messages m WHERE m.query_id = q.id) AS last_message_at
    FROM customer_queries q
    JOIN users u ON u.id = q.user_id
    LEFT JOIN escalation_cases c ON c.query_id = q.id
    LEFT JOIN users a ON a.id = c.assigned_admin_id
    WHERE q.escalation_reason IS NOT NULL AND q.escalation_reason != ''
"""


def _messages(db: sqlite3.Connection, query_id: str) -> list[dict]:
    rows = db.execute(
        """
        SELECT m.id, m.body, m.author_role, m.created_at, users.name AS author_name
        FROM case_messages m LEFT JOIN users ON users.id = m.author_id
        WHERE m.query_id = ? ORDER BY m.created_at, m.rowid
        """,
        (query_id,),
    ).fetchall()
    return [dict(row) for row in rows]


def _case(db: sqlite3.Connection, query_id: str) -> dict | None:
    row = db.execute(_CASE_SELECT + " AND q.id = ?", (query_id,)).fetchone()
    if row is None:
        return None
    return {**dict(row), "messages": _messages(db, query_id)}


def _insert_message(db: sqlite3.Connection, query_id: str, author_id: str, role: str, body: str, created_at: str | None = None) -> None:
    db.execute(
        "INSERT INTO case_messages (id, query_id, author_id, author_role, body, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        (uuid.uuid4().hex, query_id, author_id, role, body, created_at or utc_now()),
    )


def _employee_view(case: dict) -> dict:
    """Case fields an employee may see about their own request."""
    return {
        "id": case["id"],
        "case_status": case["case_status"],
        "assigned_admin_name": case["assigned_admin_name"],
        "resolved_at": case["resolved_at"],
        "messages": case["messages"],
    }


def list_cases(case_status: str | None = None) -> list[dict]:
    sql = _CASE_SELECT
    params: tuple = ()
    if case_status:
        sql += " AND COALESCE(c.status, 'open') = ?"
        params = (case_status,)
    sql += (
        " ORDER BY CASE COALESCE(c.status, 'open') WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END,"
        " COALESCE((SELECT MAX(m.created_at) FROM case_messages m WHERE m.query_id = q.id), q.created_at) DESC LIMIT 200"
    )
    with connection() as db:
        return [dict(row) for row in db.execute(sql, params).fetchall()]


def get_case(query_id: str) -> dict | None:
    with connection() as db:
        return _case(db, query_id)


def _require_case(db: sqlite3.Connection, query_id: str) -> dict:
    case = _case(db, query_id)
    if case is None:
        raise CaseNotFoundError("Escalated case not found.")
    return case


def _require_owned_active_case(db: sqlite3.Connection, query_id: str, admin_id: str) -> dict:
    case = _require_case(db, query_id)
    if case["case_status"] == "open":
        raise CaseStateError("Take this case before responding to the employee.")
    if case["case_status"] == "resolved":
        raise CaseStateError("This case is already resolved.")
    if case["assigned_admin_id"] != admin_id:
        raise CaseStateError(f"This case is assigned to {case['assigned_admin_name'] or 'another administrator'}.")
    return case


def take_case(query_id: str, admin_id: str) -> dict:
    with connection() as db:
        case = _require_case(db, query_id)
        if case["case_status"] == "resolved":
            raise CaseStateError("This case is already resolved.")
        # The primary key makes assignment atomic: only the first admin's insert succeeds.
        db.execute(
            """
            INSERT INTO escalation_cases (query_id, status, assigned_admin_id, assigned_at)
            VALUES (?, 'in_progress', ?, ?) ON CONFLICT(query_id) DO NOTHING
            """,
            (query_id, admin_id, utc_now()),
        )
        case = _require_case(db, query_id)
        if case["assigned_admin_id"] != admin_id:
            raise CaseStateError(f"This case is already assigned to {case['assigned_admin_name'] or 'another administrator'}.")
        return case


def add_reply(query_id: str, admin_id: str, body: str) -> dict:
    with connection() as db:
        _require_owned_active_case(db, query_id, admin_id)
        _insert_message(db, query_id, admin_id, "hr", body)
        return _require_case(db, query_id)


def resolve_case(query_id: str, admin_id: str, note: str | None = None) -> dict:
    with connection() as db:
        _require_owned_active_case(db, query_id, admin_id)
        now = utc_now()
        if note:
            _insert_message(db, query_id, admin_id, "hr", note, now)
        db.execute(
            "UPDATE escalation_cases SET status = 'resolved', resolved_at = ? WHERE query_id = ? AND status = 'in_progress'",
            (now, query_id),
        )
        return _require_case(db, query_id)


def _require_employee_case(db: sqlite3.Connection, query_id: str, user_id: str) -> dict:
    case = _case(db, query_id)
    # Report another employee's case as missing so case IDs reveal nothing.
    if case is None or case["user_id"] != user_id:
        raise CaseNotFoundError("HR case not found.")
    return case


def get_employee_case(query_id: str, user_id: str) -> dict:
    with connection() as db:
        return _employee_view(_require_employee_case(db, query_id, user_id))


def add_employee_message(query_id: str, user_id: str, body: str) -> dict:
    with connection() as db:
        case = _require_employee_case(db, query_id, user_id)
        if case["case_status"] == "resolved":
            raise CaseStateError("HR has resolved this case. Start a new chat for a new question.")
        _insert_message(db, query_id, user_id, "employee", body)
        return _employee_view(_require_case(db, query_id))


def attach_case_details(requests: list[dict]) -> list[dict]:
    """Add case status, assignee name and the HR conversation to an employee's request rows."""
    escalated = [item["id"] for item in requests if item.get("escalation_reason")]
    cases: dict[str, dict] = {}
    if escalated:
        with connection() as db:
            for query_id in escalated:
                case = _case(db, query_id)
                if case is not None:
                    cases[query_id] = case
    for item in requests:
        case = cases.get(item["id"])
        item["case_status"] = case["case_status"] if case else None
        item["assigned_admin_name"] = case["assigned_admin_name"] if case else None
        item["case_messages"] = case["messages"] if case else []
    return requests
