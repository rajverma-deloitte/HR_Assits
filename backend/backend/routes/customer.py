import logging
import re

from fastapi import APIRouter, Depends, HTTPException, status

from agent.retrieval.employee_search import (
    _employee_code_in_query,
    answer_employee_profile_query,
    format_employee_profile,
    get_employee_by_id,
    get_employee_for_email,
    resolve_follow_up_employee_query,
)
from backend.backend import auth_store
from backend.backend import case_store
from backend.backend.case_store import attach_case_details
from backend.backend.config import settings
from backend.backend.security import current_user
from backend.backend.schemas.agent import AgentRequest, ConversationMessage
from backend.backend.schemas.case import CaseReplyRequest


logger = logging.getLogger(__name__)


def run_agent(
    query: str,
    history: list[ConversationMessage] | None = None,
    hr_context: list[str] | None = None,
    is_admin: bool = False,
) -> dict:
    from agent.agent import run_agent as process_query

    if is_admin:
        return process_query(query, history=history, hr_context=hr_context, is_admin=True)
    return process_query(query, history=history, hr_context=hr_context)


router = APIRouter(tags=["Employee HR"])
_PROJECT_LOOKUP = re.compile(r"\b(?:projects?|allocations?|allocated)\b", re.IGNORECASE)


def _requests_own_employee_profile(message: str) -> bool:
    normalized = re.sub(r"[_-]", " ", message.casefold())
    if re.search(r"\bmy\s+(?:(?:employee|staff)\s+(?:id|code|number)|id|code)\b", normalized):
        return True
    if re.fullmatch(r"(?:what is |what's |show |give me )?(?:the )?employee (?:id|code)\??", normalized.strip()):
        return True
    return "my employee" in normalized and any(
        detail in normalized for detail in ("code", "id", "profile", "details", "record")
    )


def _requests_own_employee_data(message: str) -> bool:
    normalized = message.casefold()
    refers_to_self = re.search(r"\b(my|mine|myself)\b", normalized) or re.search(
        r"\b(?:where|what|who|when|which)\b.*\b(?:am i|do i|did i|have i|can i)\b",
        normalized,
    )
    personal_fields = (
        "employee", "profile", "detail", "record", "code", " id", "location", "country",
        "manager", "department", "designation", "title", "grade", "employment", "status",
        "skill", "project", "experience", "joining", "salary", "pay",
        "compensation", "office", "business unit", "service line", "functional area",
        "team", "balance", "work", "current", "boss", "supervisor",
    )
    has_personal_field = any(
        re.search(rf"\b{re.escape(field.strip())}\b", normalized)
        for field in personal_fields
    )
    return bool(refers_to_self and has_personal_field)


def _employee_for_user(user: dict) -> dict | None:
    linked_code = auth_store.get_linked_employee_code(user["id"])
    if linked_code:
        return get_employee_by_id(linked_code)
    return get_employee_for_email(user["email"])


@router.get("/employee/me")
def get_my_employee_profile(user: dict = Depends(current_user)):
    if user["role"] != "customer":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Employee access is required.")
    try:
        employee = _employee_for_user(user)
    except Exception as error:
        logger.exception("Employee profile lookup failed for user_id=%s", user["id"])
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Employee profile lookup is unavailable.",
        ) from error
    if employee is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is not linked to an employee profile.",
        )
    return {"employee": employee}


@router.post("/employee/query")
@router.post("/customer/query", include_in_schema=False)
def submit_query(request: AgentRequest, user: dict = Depends(current_user)):
    if user["role"] != "customer":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Employee access is required.")

    profile_query = resolve_follow_up_employee_query(request.message, request.history)
    employee_code = _employee_code_in_query(profile_query)
    if employee_code and not employee_code.startswith("ASQ"):
        employee_code = None
    if employee_code or _requests_own_employee_profile(request.message):
        try:
            employee = _employee_for_user(user)
        except Exception as error:
            logger.exception("Employee profile lookup failed for user_id=%s", user["id"])
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Employee profile lookup is unavailable.",
            ) from error
        if employee is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is not linked to an employee profile.",
            )
        if employee_code and employee_code != employee["employee_code"].upper():
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only access your own employee profile.",
            )

        query_id = auth_store.create_customer_query(user["id"], request.message)
        response = answer_employee_profile_query(profile_query, employee)
        auth_store.complete_customer_query(query_id, response, "Employee Profile", None)
        return {
            "request_id": query_id,
            "employee_query": request.message,
            "intent": {"intent": "employee_profile"},
            "hr_context": [],
            "generated_response": response,
            "escalation": {"decision": "HANDLE_AUTOMATICALLY"},
        }

    hr_context = None
    if _requests_own_employee_data(request.message):
        try:
            employee = _employee_for_user(user)
        except Exception as error:
            logger.exception("Employee profile lookup failed for user_id=%s", user["id"])
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Employee profile lookup is unavailable.",
            ) from error
        if employee is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is not linked to an employee profile.",
            )
        if len(request.message.split()) <= 8 and _PROJECT_LOOKUP.search(request.message):
            # Project data is a plain profile lookup; answering it directly avoids the model misreading an empty field.
            query_id = auth_store.create_customer_query(user["id"], request.message)
            response = answer_employee_profile_query(request.message, employee)
            auth_store.complete_customer_query(query_id, response, "Employee Profile", None)
            return {
                "request_id": query_id,
                "employee_query": request.message,
                "intent": {"intent": "employee_profile"},
                "hr_context": [],
                "generated_response": response,
                "escalation": {"decision": "HANDLE_AUTOMATICALLY"},
            }
        hr_context = [
            "Authenticated employee profile for the current user:\n"
            + format_employee_profile(employee)
        ]

    if settings.openrouter_api_key is None or not settings.openrouter_api_key.get_secret_value().strip():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AssistIQ is not configured. Please contact HR.",
        )

    query_id = auth_store.create_customer_query(user["id"], request.message)
    try:
        if hr_context is None:
            result = run_agent(request.message, history=request.history)
        else:
            result = run_agent(request.message, history=request.history, hr_context=hr_context)
    except Exception:
        logger.exception("HR agent failed while processing request_id=%s", query_id)
        auth_store.fail_customer_query(query_id)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AssistIQ could not process your request. Please try again.",
        ) from None

    escalation = result.get("escalation") or {}
    intent = result.get("intent") or {}
    intent_name = (
        intent.get("intent") or intent.get("category") or intent.get("label")
        if isinstance(intent, dict)
        else str(intent)
    )
    escalation_reason = (
        escalation.get("reason")
        if isinstance(escalation, dict) and str(escalation.get("decision", "")).upper() == "ESCALATE"
        else None
    )
    response = result.get("generated_response", "")
    auth_store.complete_customer_query(query_id, response, str(intent_name or "Unclassified"), escalation_reason)
    return {
        "request_id": query_id,
        "employee_query": result.get("employee_query", request.message),
        "intent": result["intent"],
        "hr_context": result.get("hr_context", []),
        "generated_response": response,
        "escalation": result["escalation"],
    }


@router.get("/employee/requests")
@router.get("/customer/queries", include_in_schema=False)
def list_my_queries(user: dict = Depends(current_user)):
    if user["role"] != "customer":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Employee access is required.")
    return {"requests": attach_case_details(auth_store.list_customer_queries(user["id"]))}


def _require_employee(user: dict) -> None:
    if user["role"] != "customer":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Employee access is required.")


@router.get("/employee/cases/{case_id}")
def get_my_case(case_id: str, user: dict = Depends(current_user)):
    _require_employee(user)
    try:
        return case_store.get_employee_case(case_id, user["id"])
    except case_store.CaseNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from None


@router.post("/employee/cases/{case_id}/messages")
def message_hr(case_id: str, request: CaseReplyRequest, user: dict = Depends(current_user)):
    _require_employee(user)
    try:
        return case_store.add_employee_message(case_id, user["id"], request.message)
    except case_store.CaseNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from None
    except case_store.CaseStateError as error:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(error)) from None
