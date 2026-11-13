import logging

from fastapi import APIRouter, Depends, HTTPException, status

from backend.backend import auth_store
from backend.backend.config import settings
from backend.backend.security import current_user
from backend.backend.schemas.agent import AgentRequest, ConversationMessage


logger = logging.getLogger(__name__)


def run_agent(query: str, history: list[ConversationMessage] | None = None) -> dict:
    from agent.agent import run_agent as process_query

    return process_query(query, history=history)


router = APIRouter(tags=["Customer"])


@router.post("/customer/query")
def submit_query(request: AgentRequest, user: dict = Depends(current_user)):
    if user["role"] != "customer":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Customer access is required.")
    if settings.openrouter_api_key is None or not settings.openrouter_api_key.get_secret_value().strip():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The support assistant is not configured. Please contact support.",
        )

    query_id = auth_store.create_customer_query(user["id"], request.message)
    try:
        result = run_agent(request.message, history=request.history)
    except Exception:
        logger.exception("Support agent failed while processing request_id=%s", query_id)
        auth_store.fail_customer_query(query_id)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The support assistant could not process your request. Please try again.",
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
        "customer_query": result["customer_query"],
        "intent": result["intent"],
        "historical_context": result["historical_context"],
        "generated_response": response,
        "escalation": result["escalation"],
    }


@router.get("/customer/queries")
def list_my_queries(user: dict = Depends(current_user)):
    if user["role"] != "customer":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Customer access is required.")
    return {"queries": auth_store.list_customer_queries(user["id"])}
