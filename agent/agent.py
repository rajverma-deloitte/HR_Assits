from agent.intent.jev_classifier import classify_intent
from agent.retrieval.search import search_similar_queries
from agent.generation.response import generate_response
from agent.escalation.decision import decide_escalation
from backend.backend.schemas.agent import ConversationMessage

def run_agent(customer_query: str, history: list[ConversationMessage] | None = None):
    intent_result = classify_intent(customer_query)

    historical_context = search_similar_queries(
        customer_query,
        top_k=3
    )
    if historical_context:
        similarity_score = float(historical_context[0]["similarity"])
    else:
        similarity_score = 0.0

    generated_response = generate_response(
        customer_query= customer_query,
        intent= intent_result,
        historical_context= historical_context,
        history=history,
    )

    escalation_result = decide_escalation(
        customer_query=customer_query,
        intent=intent_result,
        similarity_score = similarity_score,
        historical_context=historical_context
    ) 

    for item in historical_context:
        if "similarity" in item:
            item["similarity"] = float(item["similarity"])

            if "score" in item:
                item["score"] = float(item["score"])

    return{
        "customer_query" : customer_query,
        "intent" :intent_result,
        "historical_context" : historical_context,
        "generated_response" : generated_response,
        "escalation" : escalation_result

    }  

if __name__ == "__main__":
    test_query = "my account got hacked i need immidiate help"
    result = run_agent(test_query)
    print("\n" + "=" * 60)
    print("FINAL RESULT")
    print("=" * 60)
    print(result)