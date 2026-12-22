import importlib
import sys
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from agent.escalation.decision import decide_escalation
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
        ConversationMessage(role="user", text="How do I request annual leave?"),
        ConversationMessage(role="assistant", text="Your HR portal has the request form."),
    ]

    module.generate_response("Where do I find the form?", {"intent": "benefits_and_leave"}, [], history=history)

    messages = post.call_args.kwargs["json"]["messages"]
    assert messages[1:3] == [
        {"role": "user", "content": "How do I request annual leave?"},
        {"role": "assistant", "content": "Your HR portal has the request form."},
    ]
    assert messages[-1] == {"role": "user", "content": "Where do I find the form?"}
    assert "without repeating greetings" in messages[0]["content"]
    assert "Do not invent company policies" in messages[0]["content"]


def test_first_turn_still_works_without_history(generator):
    module, post = generator

    reply = module.generate_response("How do I request annual leave?", "benefits_and_leave", [])

    assert reply == "Please check the tracking number."
    messages = post.call_args.kwargs["json"]["messages"]
    assert len(messages) == 2
    assert messages[-1] == {"role": "user", "content": "How do I request annual leave?"}
    assert "No approved company-specific HR policy material is available." in messages[0]["content"]


def test_admin_response_allows_general_questions_and_authorized_records(generator):
    module, post = generator

    module.generate_response("Summarize this record", "other", ["Authorized employee record: test"], is_admin=True)

    prompt = post.call_args.kwargs["json"]["messages"][0]["content"]
    assert "authenticated HR administrator" in prompt
    assert "questions outside HR" in prompt
    assert "employee information supplied in authorized reference material" in prompt
    assert "Do not invent employee" in prompt
    assert "Never disclose or guess another employee" not in prompt


def test_hr_intent_classifier_uses_employee_service_categories(monkeypatch):
    response = SimpleNamespace(
        raise_for_status=lambda: None,
        json=lambda: {"answers": {"intent": {"choice": "benefits_and_leave", "confidence": 0.9, "probabilities": {}}}},
    )
    post = Mock(return_value=response)
    classifier = importlib.import_module("agent.intent.jev_classifier")
    monkeypatch.setattr(classifier, "requests", SimpleNamespace(post=post))
    monkeypatch.setattr(settings, "openrouter_api_key", SecretStr("test-key"))

    result = classifier.classify_intent("How do I request annual leave?")

    assert result["intent"] == "benefits_and_leave"
    criteria = post.call_args.kwargs["json"]["questions"]["intent"]["criteria"]
    assert "benefits_and_leave" in criteria
    assert "delivery_issue" not in criteria


@pytest.mark.parametrize(
    ("choice", "message", "expected"),
    [
        ("Employee Profile", "What is my employee code?", "employee_profile"),
        ("unknown JEV label", "How do I request annual leave?", "benefits_and_leave"),
    ],
)
def test_hr_intent_classifier_normalizes_jev_choices(monkeypatch, choice, message, expected):
    response = SimpleNamespace(
        raise_for_status=lambda: None,
        json=lambda: {"answers": {"intent": {"choice": choice}}},
    )
    classifier = importlib.import_module("agent.intent.jev_classifier")
    monkeypatch.setattr(classifier, "requests", SimpleNamespace(post=Mock(return_value=response)))
    monkeypatch.setattr(settings, "openrouter_api_key", SecretStr("test-key"))

    result = classifier.classify_intent(message)

    assert result["intent"] == expected
    assert result["confidence"] == 0.0
    assert result["probabilities"] == {}


def test_sensitive_hr_requests_escalate_to_specialist():
    result = decide_escalation("workplace_relations", "I need help with harassment at work.")

    assert result["decision"] == "ESCALATE"
    assert "HR specialist" in result["reason"]


def test_api_forwards_validated_history(monkeypatch):
    history = [
        {"role": "user", "text": "How do I request annual leave?"},
        {"role": "assistant", "text": "Which dates do you need?"},
    ]
    agent = Mock(return_value={
        "employee_query": "Which leave types are available?",
        "intent": {"intent": "benefits_and_leave"},
        "hr_context": [],
        "generated_response": "Please check the HR portal for your leave balance.",
        "escalation": {"decision": "HANDLE_AUTOMATICALLY"},
    })
    monkeypatch.setattr(customer, "run_agent", agent)
    monkeypatch.setattr(settings, "openrouter_api_key", SecretStr("test-key"))
    monkeypatch.setattr(customer.auth_store, "create_customer_query", Mock(return_value="request-id"))
    monkeypatch.setattr(customer.auth_store, "complete_customer_query", Mock())
    app.dependency_overrides[current_user] = lambda: {"id": "customer-id", "role": "customer"}
    try:
        response = TestClient(app).post(
            "/api/v1/employee/query", json={"message": "Which leave types are available?", "history": history},
        )
    finally:
        app.dependency_overrides.pop(current_user, None)

    assert response.status_code == 200
    agent.assert_called_once_with(
        "Which leave types are available?", history=[ConversationMessage(**message) for message in history],
    )


def test_agent_pipeline_passes_history_to_response_generation(monkeypatch):
    generate = Mock(return_value="Please check the HR portal for your leave balance.")
    classify = Mock(return_value={"intent": "benefits_and_leave"})
    monkeypatch.setitem(sys.modules, "agent.intent.jev_classifier", SimpleNamespace(classify_intent=classify))
    monkeypatch.setitem(sys.modules, "agent.generation.response", SimpleNamespace(generate_response=generate))
    # Import the real orchestration without loading embedding models or making API calls.
    monkeypatch.delitem(sys.modules, "agent.agent", raising=False)
    history = [ConversationMessage(role="assistant", text="Which dates do you need?")]
    hr_context = ["Authenticated employee profile for the current user:\nReporting manager: Ravi Kumar"]
    try:
        result = customer.run_agent("Who is my current manager?", history=history, hr_context=hr_context)
    finally:
        sys.modules.pop("agent.agent", None)

    generate.assert_called_once_with(
        employee_query="Who is my current manager?",
        intent={"intent": "benefits_and_leave"},
        hr_context=hr_context,
        history=history,
    )
    assert result["generated_response"] == "Please check the HR portal for your leave balance."


def test_agent_pipeline_passes_admin_context_to_response_generation(monkeypatch):
    generate = Mock(return_value="Here is the answer.")
    monkeypatch.setitem(sys.modules, "agent.intent.jev_classifier", SimpleNamespace(classify_intent=Mock(return_value={"intent": "other"})))
    monkeypatch.setitem(sys.modules, "agent.generation.response", SimpleNamespace(generate_response=generate))
    monkeypatch.delitem(sys.modules, "agent.agent", raising=False)
    try:
        result = customer.run_agent("Summarize this record", hr_context=["Authorized employee record: test"], is_admin=True)
    finally:
        sys.modules.pop("agent.agent", None)

    assert result["generated_response"] == "Here is the answer."
    assert generate.call_args.kwargs["is_admin"] is True


def _load_agent_with_knowledge(monkeypatch, matches, grounded_answer):
    generate = Mock(return_value="LLM-only answer")
    grounded = Mock(return_value=grounded_answer)
    monkeypatch.setitem(sys.modules, "agent.intent.jev_classifier", SimpleNamespace(classify_intent=Mock(return_value={"intent": "other"})))
    monkeypatch.setitem(sys.modules, "agent.generation.response", SimpleNamespace(generate_response=generate))
    monkeypatch.setitem(sys.modules, "agent.generation.grounded", SimpleNamespace(
        NOT_FOUND_MESSAGE="NOT FOUND", answer_from_knowledge=grounded,
    ))
    monkeypatch.setitem(sys.modules, "agent.retrieval.knowledge_base", SimpleNamespace(
        search_knowledge=Mock(return_value=matches), get_documents=Mock(return_value={}),
    ))
    monkeypatch.delitem(sys.modules, "agent.agent", raising=False)
    return generate, grounded


def test_questions_without_profile_context_are_answered_only_from_the_knowledge_base(monkeypatch):
    match = {"source": "departments.md", "title": "Departments", "heading": "", "kind": "content", "content": "x"}
    generate, grounded = _load_agent_with_knowledge(monkeypatch, [match], "Five departments.\n\nSource: Departments")
    try:
        result = customer.run_agent("How many departments are there?", is_admin=True)
    finally:
        sys.modules.pop("agent.agent", None)

    assert result["generated_response"] == "Five departments.\n\nSource: Departments"
    assert result["sources"] == ["departments.md"]
    generate.assert_not_called()


def test_escalated_requests_answer_with_contact_hr_message(monkeypatch):
    match = {"source": "x.md", "title": "X", "heading": "", "kind": "content", "content": "x"}
    _load_agent_with_knowledge(monkeypatch, [match], "Some answer")
    try:
        result = customer.run_agent("I need help with harassment at work.")
    finally:
        sys.modules.pop("agent.agent", None)

    assert result["escalation"]["decision"] == "ESCALATE"
    assert result["generated_response"] == "Please contact HR or Admin Team"
    assert result["sources"] == []


def test_questions_missing_from_the_knowledge_base_are_not_guessed(monkeypatch):
    generate, grounded = _load_agent_with_knowledge(monkeypatch, [], None)
    try:
        result = customer.run_agent("How do I raise a ticket for a software issue?")
    finally:
        sys.modules.pop("agent.agent", None)

    assert result["generated_response"] == "NOT FOUND"
    generate.assert_not_called()
    grounded.assert_not_called()


def test_admin_gets_data_unavailable_message_instead_of_contact_hr(monkeypatch):
    _load_agent_with_knowledge(monkeypatch, [], None)
    try:
        missing = customer.run_agent("What is the cafeteria menu?", is_admin=True)
        escalated = customer.run_agent("I need help with harassment at work.", is_admin=True)
    finally:
        sys.modules.pop("agent.agent", None)

    assert missing["generated_response"] == "Data not available. Please contact Admin."
    assert escalated["generated_response"] == "Data not available. Please contact Admin."
