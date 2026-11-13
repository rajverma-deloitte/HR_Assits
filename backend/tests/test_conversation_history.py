import importlib
import sys
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from backend.backend.config import settings
from backend.backend.main import app
from backend.backend.routes import customer
from backend.backend.schemas.agent import ConversationMessage
from backend.backend.security import current_user


@pytest.fixture
def generator(monkeypatch):
    post = Mock(return_value=SimpleNamespace(
        raise_for_status=lambda: None,
        json=lambda: {"choices": [{"message": {"content": "Please check the tracking number."}}]},
    ))
    requests = SimpleNamespace(post=post)
    monkeypatch.setitem(sys.modules, "requests", requests)
    module = importlib.import_module("agent.generation.response")
    monkeypatch.setattr(module, "requests", requests)
    monkeypatch.setattr(settings, "openrouter_api_key", SecretStr("test-key"))
    return module, post


def test_follow_up_sends_prior_turns_and_avoids_repeated_apologies(generator):
    module, post = generator
    history = [
        ConversationMessage(role="user", text="My order is late."),
        ConversationMessage(role="assistant", text="Sorry to hear that. Do you have the tracking number?"),
    ]

    module.generate_response("Yes, it is ABC123.", {"intent": "delivery_issue"}, [], history=history)

    messages = post.call_args.kwargs["json"]["messages"]
    assert messages[1:3] == [
        {"role": "user", "content": "My order is late."},
        {"role": "assistant", "content": "Sorry to hear that. Do you have the tracking number?"},
    ]
    assert messages[-1] == {"role": "user", "content": "Yes, it is ABC123."}
    assert "Do not repeat greetings or apologies" in messages[0]["content"]
    assert "ABC123" not in messages[0]["content"]


def test_first_turn_still_works_without_history(generator):
    module, post = generator

    reply = module.generate_response("My order is late.", "delivery_issue", [])

    assert reply == "Please check the tracking number."
    messages = post.call_args.kwargs["json"]["messages"]
    assert len(messages) == 2
    assert messages[-1] == {"role": "user", "content": "My order is late."}
    assert "No relevant historical cases were found." in messages[0]["content"]


def test_api_forwards_validated_history(monkeypatch):
    history = [
        {"role": "user", "text": "My order is late."},
        {"role": "assistant", "text": "What is your tracking number?"},
    ]
    agent = Mock(return_value={
        "customer_query": "ABC123",
        "intent": {"intent": "delivery_issue"},
        "historical_context": [],
        "generated_response": "Thanks, please check the carrier tracking page.",
        "escalation": {"decision": "HANDLE_AUTOMATICALLY"},
    })
    monkeypatch.setattr(customer, "run_agent", agent)
    monkeypatch.setattr(settings, "openrouter_api_key", SecretStr("test-key"))
    monkeypatch.setattr(customer.auth_store, "create_customer_query", Mock(return_value="request-id"))
    monkeypatch.setattr(customer.auth_store, "complete_customer_query", Mock())
    app.dependency_overrides[current_user] = lambda: {"id": "customer-id", "role": "customer"}
    try:
        response = TestClient(app).post(
            "/api/v1/customer/query", json={"message": "ABC123", "history": history},
        )
    finally:
        app.dependency_overrides.pop(current_user, None)

    assert response.status_code == 200
    agent.assert_called_once_with(
        "ABC123", history=[ConversationMessage(**message) for message in history],
    )


def test_agent_pipeline_passes_history_to_response_generation(monkeypatch):
    generate = Mock(return_value="Please check the carrier tracking page.")
    classify = Mock(return_value={"intent": "delivery_issue"})
    search = Mock(return_value=[])
    monkeypatch.setitem(sys.modules, "agent.intent.jev_classifier", SimpleNamespace(classify_intent=classify))
    monkeypatch.setitem(sys.modules, "agent.retrieval.search", SimpleNamespace(search_similar_queries=search))
    monkeypatch.setitem(sys.modules, "agent.generation.response", SimpleNamespace(generate_response=generate))
    # Import the real orchestration without loading embedding models or making API calls.
    monkeypatch.delitem(sys.modules, "agent.agent", raising=False)
    history = [ConversationMessage(role="assistant", text="What is the tracking number?")]
    try:
        result = customer.run_agent("ABC123", history=history)
    finally:
        sys.modules.pop("agent.agent", None)

    generate.assert_called_once_with(
        customer_query="ABC123",
        intent={"intent": "delivery_issue"},
        historical_context=[],
        history=history,
    )
    assert result["generated_response"] == "Please check the carrier tracking page."
