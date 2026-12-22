import logging
import re

from fastapi import APIRouter, Depends, HTTPException, status

from agent.retrieval.admin_employee_query import answer_planned_employee_search, plan_employee_search
from agent.retrieval.employee_search import (
    _employee_code_in_query,
    answer_employee_name_query,
    format_employee_profile,
    resolve_follow_up_employee_query,
    search_employee_profiles_faiss,
    search_employees_by_experience,
    search_employees_by_primary_skills,
)
from backend.backend.auth_store import dashboard_data
from backend.backend.config import settings
from backend.backend.routes.customer import run_agent
from backend.backend.routes.employees import ask_employee_agent
from backend.backend.schemas.agent import AgentRequest
from backend.backend.schemas.employee import EmployeeAgentRequest
from backend.backend.security import admin_user


router = APIRouter(prefix="/admin", tags=["Administration"])
logger = logging.getLogger(__name__)
EMPLOYEE_SEARCH_TERMS = r"\b(?:employees?|staff|people|workers|developers?|engineers?|programmers?|colleagues?|candidates?|consultants?|profiles?|personnel|team members?)\b"
# Wording that signals a criteria search rather than a question about one named employee.
NAME_LOOKUP_EXCLUSIONS = r"\b(?:find|list|search|how many|count|number of|average|whose|which|with|having|than)\b"


@router.get("/dashboard")
def dashboard(_user: dict = Depends(admin_user)):
    return dashboard_data()


@router.post("/chat")
def admin_chat(request: AgentRequest, user: dict = Depends(admin_user)):
    message = request.message
    if len(request.history) >= 2 and request.history[-1].role == "assistant" and request.history[-2].role == "user":
        previous_answer = request.history[-1].text.casefold()
        clarification = re.fullmatch(r"\s*(more|less)(?:\s+than)?(?:\s+(\d+(?:\.\d+)?))?\s*(?:years?|yrs?)?\s*[?.!]?\s*", message, re.IGNORECASE)
        if clarification and "whether experience should be more than or less than" in previous_answer:
            previous_query = request.history[-2].text
            previous_comparison = re.search(
                r"\b(?:experience|experiance|experiace|exp)\s+than\s+(\d+(?:\.\d+)?)\s*(?:years?|yrs?)?",
                previous_query, flags=re.IGNORECASE,
            )
            if previous_comparison:
                threshold = clarification.group(2) or previous_comparison.group(1)
                message = previous_query[:previous_comparison.start()] + f"experience {clarification.group(1)} than {threshold} years" + previous_query[previous_comparison.end():]
    message = resolve_follow_up_employee_query(message, request.history)
    employee_code = _employee_code_in_query(message)
    if employee_code and employee_code.startswith("ASQ"):
        result = ask_employee_agent(EmployeeAgentRequest(query=message), user)
        return {"answer": result["answer"]}
    aggregate_request = bool(re.search(r"\b(?:how many|count|number of|average)\b", message, re.IGNORECASE)) and bool(
        re.search(EMPLOYEE_SEARCH_TERMS, message, re.IGNORECASE)
    )
    if not aggregate_request and not re.search(NAME_LOOKUP_EXCLUSIONS, message, re.IGNORECASE):
        try:
            name_answer = answer_employee_name_query(message)
        except Exception:
            # Name lookup is best-effort; the other routes below still apply.
            logger.exception("Admin employee name lookup failed")
            name_answer = None
        if name_answer is not None:
            return {"answer": name_answer}
    try:
        employee_search = None if aggregate_request else search_employees_by_primary_skills(message)
        if employee_search is None and not aggregate_request:
            employee_search = search_employees_by_experience(message)
    except Exception:
        logger.exception("Admin employee criteria search failed")
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Employee search is unavailable.") from None
    needs_planning = employee_search is not None and employee_search.startswith((
        "This search supports", "Specify total experience", "Specify primary skills",
        "Specify the primary skills", "Please specify whether experience",
        "The requested primary skills could not be matched",
    ))
    if employee_search is not None and not needs_planning:
        return {"answer": employee_search}
    employee_request = aggregate_request or needs_planning or (re.search(EMPLOYEE_SEARCH_TERMS, message, re.IGNORECASE) and re.search(
        r"\b(?:find|list|show|search|identify|recommend|suggest|give|name|which|who|need|want|wanted|looking for|how many|count|number of|average)\b",
        message, re.IGNORECASE,
    )) or bool(re.search(r"\bwho\b.*\b(?:knows|has|have|works?|skills?|experience|experiance|experiace)\b", message, re.IGNORECASE))
    hr_context = None
    if employee_request:
        if re.search(r"\b(?:experience|experiance|experiace|exp)\s+than\s+\d", message, re.IGNORECASE):
            return {"answer": "Please specify whether experience should be more than or less than the number of years."}
        if settings.openrouter_api_key is None or not settings.openrouter_api_key.get_secret_value().strip():
            raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="AssistIQ is not configured.")
        try:
            plan = plan_employee_search(message)
        except Exception:
            logger.exception("Admin employee search planning failed")
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="AssistIQ could not interpret the employee search. Please try again.") from None
        if plan.mode == "clarify":
            return {"answer": plan.clarification or "Please clarify the employee search criteria."}
        if re.search(r"\baverage\b", message, re.IGNORECASE):
            return {"answer": "Average calculations are not yet supported for employee profiles."}
        if plan.mode in {"list", "count"} and (plan.mode == "count") != aggregate_request:
            return {"answer": "Please clarify whether you need an employee list or a count."}
        if plan.mode in {"list", "count"}:
            try:
                return {"answer": answer_planned_employee_search(message, plan)}
            except Exception:
                logger.exception("Admin planned employee search failed")
                raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Employee search is unavailable.") from None
        if re.search(r"\b(?:how many|count|number of|average|total|more than|less than|at least|at most|over|under|above|below|years?|yrs?|experience|experiance|experiace|exp|salary|pay|primary\s+skills?)\b|[<>]=?", message, re.IGNORECASE):
            return {"answer": "Please clarify the exact employee search criteria; semantic matches cannot reliably apply those filters."}
        limit = min(plan.limit, 10)
        try:
            profiles = search_employee_profiles_faiss(message, top_k=limit)
        except Exception:
            logger.exception("Admin employee semantic search failed")
            raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Employee search is unavailable.") from None
        if not profiles:
            return {"answer": "No sufficiently similar employee profiles were found."}
        hr_context = ["Approximate semantic matches, not verified filters or a complete employee list:\n" + format_employee_profile(profile) for profile in profiles]
    if settings.openrouter_api_key is None or not settings.openrouter_api_key.get_secret_value().strip():
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="AssistIQ is not configured.")
    try:
        if hr_context is None:
            result = run_agent(request.message, history=request.history, is_admin=True)
        else:
            result = run_agent(request.message, history=request.history, hr_context=hr_context, is_admin=True)
    except Exception:
        logger.exception("Admin AssistIQ request failed")
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="AssistIQ could not process your request.") from None
    answer = result.get("generated_response", "")
    if hr_context is not None:
        answer = "Based on approximate, non-exhaustive employee profile matches:\n\n" + answer
    return {"answer": answer}
