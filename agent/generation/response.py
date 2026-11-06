import requests

from backend.backend.config import settings


OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"


def generate_response(customer_query: str, intent: str, historical_context: list[dict]) -> str:
    if settings.openrouter_api_key is None:
        raise RuntimeError("Set OPENROUTER_API_KEY in the backend environment.")

    cases = []
    for index, case in enumerate(historical_context, start=1):
        similarity = float(case.get("similarity", case.get("score", 0.0)))
        cases.append(
            f"""Historical Case {index}
Customer Query: {case['customer_query']}
Support Response: {case['support_response']}
Similarity Score: {similarity:.4f}"""
        )
    historical_context_text = "\n\n".join(cases) or "No relevant historical cases were found."

    response = requests.post(
        OPENROUTER_URL,
        headers={
            "Authorization": f"Bearer {settings.openrouter_api_key.get_secret_value()}",
            "Content-Type": "application/json",
        },
        json={
            "model": settings.openrouter_model,
            "messages": [
                {
                    "role": "system",
                    "content": (
                        "You are a helpful, professional customer support agent. Use relevant "
                        "historical cases as context, but do not claim to have performed actions "
                        "or verified account/order data unless the evidence says so. If the "
                        "context is insufficient, say what information is needed."
                    ),
                },
                {
                    "role": "user",
                    "content": (
                        f"Customer request: {customer_query}\n"
                        f"Detected intent: {intent}\n"
                        f"Relevant historical cases:\n{historical_context_text}\n"
                        "Respond directly to the customer."
                    ),
                },
            ],
            "temperature": 0.5,
            "max_tokens": 300,
        },
        timeout=60,
    )
    response.raise_for_status()
    return response.json()["choices"][0]["message"]["content"].strip()
