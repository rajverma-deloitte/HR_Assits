import logging
import re

from agent.intent.jev_classifier import classify_intent
from agent.generation.response import generate_response
from agent.generation.grounded import NOT_FOUND_MESSAGE, answer_from_knowledge
from agent.escalation.decision import ADMIN_DATA_UNAVAILABLE_MESSAGE, CONTACT_HR_MESSAGE, decide_escalation
from agent.retrieval.knowledge_base import get_documents, search_knowledge
from backend.backend.schemas.agent import ConversationMessage


logger = logging.getLogger(__name__)
KNOWLEDGE_UNAVAILABLE_MESSAGE = "The company knowledge base is unavailable right now. Please try again later."
_GREETING = re.compile(r"\s*(?:hi|hello|hey|hii+|good\s+(?:morning|afternoon|evening))\b[\s!.,]*", re.IGNORECASE)
_THANKS = re.compile(r"\s*(?:thanks?|thank\s+you|thx|ok(?:ay)?|great|cool|got\s+it)\b[\s!.,]*(?:a\s+lot|so\s+much)?[\s!.,]*", re.IGNORECASE)


def _small_talk_reply(query: str) -> str | None:
    if _GREETING.fullmatch(query):
        return "Hello! Ask me a question and I'll answer from the company knowledge base."
    if _THANKS.fullmatch(query):
        return "You're welcome. Let me know if you have another question."
    return None


def _answer_from_knowledge_base(query: str, history: list[ConversationMessage] | None) -> tuple[str, list[str]]:
    """Answer only from the knowledge base. Returns the answer and the source documents used."""
    small_talk = _small_talk_reply(query)
    if small_talk:
        return small_talk, []
    try:
        matches = search_knowledge(query)
        previous_question = next((m.text for m in reversed(history or []) if m.role == "user"), None)
        if not matches and previous_question:
            # Follow-ups such as "and the second one?" only make sense with the earlier question.
            matches = search_knowledge(f"{previous_question} {query}")
        if not matches:
            return NOT_FOUND_MESSAGE, []
        sources = list(dict.fromkeys(match["source"] for match in matches))[:3]
        answer = answer_from_knowledge(query, matches, get_documents(sources), history)
    except Exception:
        logger.exception("Knowledge base answer failed")
        return KNOWLEDGE_UNAVAILABLE_MESSAGE, []
    return (answer, sources) if answer else (NOT_FOUND_MESSAGE, [])


def run_agent(
    employee_query: str,
    history: list[ConversationMessage] | None = None,
    hr_context: list[str] | None = None,
    is_admin: bool = False,
):
    intent_result = classify_intent(employee_query)

    sources: list[str] = []
    if hr_context:
        # Verified employee profile data is the reference material for this answer.
        response_options = {"is_admin": True} if is_admin else {}
        generated_response = generate_response(
            employee_query=employee_query,
            intent=intent_result,
            hr_context=hr_context,
            history=history,
            **response_options,
        )
    else:
        generated_response, sources = _answer_from_knowledge_base(employee_query, history)

    escalation_result = decide_escalation(
        employee_query=employee_query,
        intent=intent_result,
    )
    if escalation_result["decision"] == "ESCALATE":
        generated_response = ADMIN_DATA_UNAVAILABLE_MESSAGE if is_admin else CONTACT_HR_MESSAGE
        sources = []
    elif is_admin and generated_response == NOT_FOUND_MESSAGE:
        generated_response = ADMIN_DATA_UNAVAILABLE_MESSAGE

    return {
        "employee_query": employee_query,
        "intent": intent_result,
        "hr_context": [],
        "sources": sources,
        "generated_response": generated_response,
        "escalation": escalation_result,
    }
