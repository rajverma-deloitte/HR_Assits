import logging
import re

import requests

from backend.backend.config import settings


logger = logging.getLogger(__name__)
JEV_URL = "https://openrouter.ai/api/alpha/decisions"
JEV_MODEL = "typesafe/jev-1.13"

INTENTS = {
    "benefits_and_leave": "The employee asks about annual leave, time off, leave balance, holidays, benefits, insurance, or wellbeing resources.",
    "payroll_and_compensation": "The employee asks about payslips, salary, compensation, bonuses, payroll, or a pay deduction/correction.",
    "employee_profile": "The employee asks for their own employee code or ID, profile, job title, grade, department, location, or employment status.",
    "workplace_policy": "The employee asks about workplace policy, procedures, remote work, attendance, expenses, or HR forms.",
    "career_and_development": "The employee asks about career growth, learning, training, performance, or development.",
    "recruitment": "The employee asks about recruitment, onboarding, or a job application.",
    "workplace_relations": "The employee asks about workplace concerns, conflicts, accommodations, harassment, discrimination, or conduct.",
    "hr_operations": "The employee asks about HR system access, changing personal details, or another HR service request.",
    "other": "The request is not clearly related to HR or employee services.",
}


def _fallback_intent(message: str) -> str:
    text = message.casefold()
    rules = (
        ("employee_profile", r"\b(employee code|employee id|my profile|my job title|my grade|my department|my location)\b"),
        ("payroll_and_compensation", r"\b(payroll|payslip|salary|compensation|bonus|deduction|pay is wrong)\b"),
        ("benefits_and_leave", r"\b(leave|time off|holiday|benefit|insurance|wellbeing)\b"),
        ("workplace_relations", r"\b(harassment|discrimination|retaliation|accommodation|workplace conflict|conduct)\b"),
        ("career_and_development", r"\b(career|training|learning|performance|development)\b"),
        ("recruitment", r"\b(recruitment|onboarding|job application|interview)\b"),
        ("workplace_policy", r"\b(policy|procedure|remote work|attendance|expense|form)\b"),
        ("hr_operations", r"\b(hr system|personal details|employee service|access)\b"),
    )
    for intent, pattern in rules:
        if re.search(pattern, text):
            return intent
    return "other"


def _normalize_intent(choice: object, message: str) -> str:
    if isinstance(choice, str):
        normalized = re.sub(r"[^a-z0-9]+", "_", choice.casefold()).strip("_")
        if normalized in INTENTS:
            return normalized
        for key, description in INTENTS.items():
            if choice.casefold().strip() == description.casefold():
                return key
    return _fallback_intent(message)


def classify_intent(message: str) -> dict:
    if not message or not message.strip():
        raise ValueError("Message cannot be empty or whitespace.")
    if settings.openrouter_api_key is None:
        raise RuntimeError("Set OPENROUTER_API_KEY in the backend environment.")

    payload = {
        "model": JEV_MODEL,
        "state": message.strip(),
        "questions": {
            "intent": {
                "type": "choice",
                "instructions": (
                    "Classify the employee's primary HR request. Return exactly one of the intent keys "
                    "listed in criteria; do not return a description or invent a new category."
                ),
                "criteria": INTENTS,
            }
        },
    }
    try:
        response = requests.post(
            JEV_URL,
            headers={
                "Authorization": f"Bearer {settings.openrouter_api_key.get_secret_value()}",
                "Content-Type": "application/json",
            },
            json=payload,
            timeout=30,
        )
        response.raise_for_status()
        answers = response.json().get("answers", {})
    except (requests.RequestException, ValueError):
        # The intent only labels the request; an unavailable classifier must not block the answer.
        logger.warning("Intent classifier unavailable; using keyword rules", exc_info=True)
        return {"intent": _fallback_intent(message), "confidence": 0.0, "probabilities": {}}
    answer = answers.get("intent", {}) if isinstance(answers, dict) else {}
    if not isinstance(answer, dict):
        answer = {"choice": answer}
    confidence = answer.get("confidence", 0.0)
    if not isinstance(confidence, (int, float)):
        confidence = 0.0
    probabilities = answer.get("probabilities", {})
    if not isinstance(probabilities, dict):
        probabilities = {}
    return {
        "intent": _normalize_intent(answer.get("choice"), message),
        "confidence": float(confidence),
        "probabilities": probabilities,
    }
