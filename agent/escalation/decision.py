def decide_escalation(
        intent: str,
        customer_query: str,
        similarity_score: float=0.0,
        historical_context = None
):
    """
    Decide whether a customer query should be escalated should be handled automatically or escalated to a human agent.
    """
    if isinstance(intent, dict):
        intent = intent.get("intent", "")
    query = customer_query.lower()

    high_risk_intents = {
        "payment_issue",
        "refund"
        
    }

    escalation_keywords = [
        "fraud",
        "hacked",
        "stolen",
        "lawsuit",
        "legal",
        "police",
        "chargeback",
        "unauthorized payment",
        "account compromised",
        "security breach"
    ]
    if intent.lower() in high_risk_intents:
        return {
            "decision" : "ESCALATE",
            "reason" : f"Intent '{intent}' may require human verification or intervention."
        }

    for keyword in escalation_keywords:
        if keyword in query:
            return {
                "decision" : "ESCALATE",
                "reason" : f"Customer message contains sensitive issue: '{keyword}'."
            }

    if similarity_score < 0.50:
        return {
            "decision" : "ESCALATE",
            "reason" : "No sufficiently similar historical support conversation found."
        }
    
    return {
        "decision" : "HANDLE_AUTOMATICALLY",
        "reason" : "Query does not match any high-risk intents, sensitive keywords, and has sufficient similarity to historical support conversations."
    }

if __name__ == "__main__":
    test_cases =[
        {
            "intent" : "technical_issue",
            "customer_query" : "My phone is not connecting to Wi-Fi.",
            "similarity_score" : 0.82
        },
        {
            "intent" : "refund",
            "customer_query" : "I want my money back.",
            "similarity_score" : 0.75
        },
        {
            "intent" : "account_issue",
            "customer_query" : "Someone hacked my account.",
            "similarity_score" : 0.70
        },
        {
            "intent" : "legal_issue",
            "customer_query" : "I received a notice from the police regarding my account.",
            "similarity_score" : 0.30
        }
    ]
    for case in test_cases:
        result = decide_escalation(
            intent=case["intent"],
            customer_query=case["customer_query"],
            similarity_score=case["similarity_score"],
            historical_context=case.get("historical_context" ,"")
        )
        print("\nCustomer Query:", case["customer_query"])
        print("Intent:", case["intent"])
        print("Similarity Score:", case["similarity_score"])
        print("Decision:", result["decision"])
        print("Reason:", result["reason"])