import requests

from backend.backend.config import settings


JEV_URL = "https://openrouter.ai/api/alpha/decisions"
JEV_MODEL = "typesafe/jev-1.13"

INTENTS = {
    "payment_issue": "Problems with payment, billing, duplicate charges, or being charged incorrectly.",
    "refund": "Customer is asking for a refund, money back, or information about an existing refund.",
    "delivery_issue": "Problems with delivery, shipping, delayed delivery, or an order that has not arrived.",
    "account_issue": "Problems with login, account access, password, or account information, OTP not received.",
    "cancellation": "Customer wants to cancel an order, subscription, or service.",
    "technical_issue": "Problems with the product, application, website, or a technical malfunction.",
    "other": "The customer's issue does not clearly belong to any of the other categories.",
}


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
                "instructions": "Which of the following best describes the customer's primary support issue?",
                "criteria": INTENTS,
            }
        },
    }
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
    answer = response.json()["answers"]["intent"]
    return {
        "intent": answer["choice"],
        "confidence": answer["confidence"],
        "probabilities": answer["probabilities"],
    }
