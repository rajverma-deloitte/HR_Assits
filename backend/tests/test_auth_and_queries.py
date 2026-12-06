import importlib
import sys
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from agent.retrieval.admin_employee_query import EmployeeSearchPlan
from backend.backend import auth_store
from backend.backend.config import Settings, settings
from backend.backend.main import app
from backend.backend.routes import customer
from backend.backend.routes import admin


def _client(monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "database_path", tmp_path / "test.sqlite3")
    monkeypatch.setattr(settings, "openrouter_api_key", SecretStr("test-openrouter-key"))
    auth_store.initialize_database()
    return TestClient(app)


def test_settings_load_legacy_agent_env_and_backend_env_override(tmp_path):
    legacy_env = tmp_path / "agent.env"
    backend_env = tmp_path / "backend.env"
    legacy_env.write_text(
        "OPENROUTER_API_KEY=legacy-test-key\nOPENROUTER_MODEL=legacy-model\n",
        encoding="utf-8",
    )
    backend_env.write_text("OPENROUTER_MODEL=backend-model\n", encoding="utf-8")

    config = Settings(_env_file=(legacy_env, backend_env))

    assert config.openrouter_api_key is not None
    assert config.openrouter_api_key.get_secret_value() == "legacy-test-key"
    assert config.openrouter_model == "backend-model"


def test_customer_registration_login_query_history_and_admin_access(monkeypatch, tmp_path):
    client = _client(monkeypatch, tmp_path)
    registration = client.post(
        "/api/v1/auth/register",
        json={"name": "Test Customer", "email": "customer@example.com", "password": "a-very-long-password"},
    )
    assert registration.status_code == 201
    session = registration.json()
    assert session["user"]["role"] == "customer"

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "CUSTOMER@example.com", "password": "a-very-long-password"},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    assert client.get("/api/v1/auth/me", headers=headers).json()["email"] == "customer@example.com"

    monkeypatch.setattr(
        customer,
        "run_agent",
        lambda query, history=None: {
            "employee_query": query,
            "intent": {"intent": "benefits_and_leave"},
            "hr_context": [],
            "generated_response": "I can help with your HR question.",
            "escalation": {"decision": "NO_ESCALATION"},
        },
    )
    response = client.post(
        "/api/v1/employee/query", json={"message": "How do I request annual leave?"}, headers=headers
    )
    assert response.status_code == 200
    assert response.json()["generated_response"] == "I can help with your HR question."
    saved = client.get("/api/v1/employee/requests", headers=headers).json()["requests"]
    assert len(saved) == 1
    assert saved[0]["query"] == "How do I request annual leave?"
    assert saved[0]["status"] == "answered"

    assert client.get("/api/v1/admin/dashboard", headers=headers).status_code == 403

    auth_store.bootstrap_admin("admin@example.com", "admin-password-is-long", "Support Admin")
    admin_login = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@example.com", "password": "admin-password-is-long"},
    )
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}
    dashboard = client.get("/api/v1/admin/dashboard", headers=admin_headers)
    assert dashboard.status_code == 200
    assert dashboard.json()["metrics"]["total"] == 1
    assert dashboard.json()["recent"][0]["query"] == "How do I request annual leave?"
    assert client.get("/api/v1/employee/requests", headers=admin_headers).status_code == 403

    assert client.post("/api/v1/auth/logout", headers=headers).status_code == 204
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 401


def test_admin_chat_answers_hr_and_employee_queries_and_rejects_employees(monkeypatch, tmp_path):
    client = _client(monkeypatch, tmp_path)
    registered = client.post(
        "/api/v1/auth/register",
        json={"name": "Test Employee", "email": "employee@example.com", "password": "a-very-long-password"},
    ).json()
    employee_headers = {"Authorization": f"Bearer {registered['access_token']}"}
    auth_store.bootstrap_admin("admin@example.com", "admin-password-is-long", "HR Admin")
    login = client.post("/api/v1/auth/login", json={"email": "admin@example.com", "password": "admin-password-is-long"}).json()
    admin_headers = {"Authorization": f"Bearer {login['access_token']}"}
    agent = Mock(return_value={"generated_response": "Contact HR for the policy."})
    lookup = Mock(return_value={"answer": "Location: Dublin", "employee": {"employee_code": "ASQ00002"}})
    monkeypatch.setattr(admin, "run_agent", agent)
    monkeypatch.setattr(admin, "ask_employee_agent", lookup)

    denied = client.post("/api/v1/admin/chat", json={"message": "What is the leave policy?"}, headers=employee_headers)
    general = client.post("/api/v1/admin/chat", json={"message": "What is the leave policy?"}, headers=admin_headers)
    employee = client.post("/api/v1/admin/chat", json={"message": "location of ASQ00002"}, headers=admin_headers)

    assert denied.status_code == 403
    assert general.status_code == 200 and general.json() == {"answer": "Contact HR for the policy."}
    assert employee.status_code == 200 and employee.json() == {"answer": "Location: Dublin"}
    agent.assert_called_once()
    assert agent.call_args.kwargs["is_admin"] is True
    lookup.assert_called_once()


def test_admin_chat_accepts_long_employee_questions(monkeypatch, tmp_path):
    client = _client(monkeypatch, tmp_path)
    auth_store.bootstrap_admin("admin@example.com", "admin-password-is-long", "HR Admin")
    login = client.post("/api/v1/auth/login", json={"email": "admin@example.com", "password": "admin-password-is-long"}).json()
    headers = {"Authorization": f"Bearer {login['access_token']}"}
    lookup = Mock(return_value={"answer": "Location: Dublin", "employee": {}})
    monkeypatch.setattr(admin, "ask_employee_agent", lookup)

    message = "location of ASQ00002 " + "additional context " * 40
    response = client.post("/api/v1/admin/chat", json={"message": message}, headers=headers)

    assert response.status_code == 200
    assert lookup.call_args.args[0].query == message.strip()


def test_admin_chat_uses_database_search_for_employee_criteria(monkeypatch, tmp_path):
    client = _client(monkeypatch, tmp_path)
    registered = client.post(
        "/api/v1/auth/register",
        json={"name": "Test Employee", "email": "employee@example.com", "password": "a-very-long-password"},
    ).json()
    auth_store.bootstrap_admin("admin@example.com", "admin-password-is-long", "HR Admin")
    login = client.post("/api/v1/auth/login", json={"email": "admin@example.com", "password": "admin-password-is-long"}).json()
    employee_headers = {"Authorization": f"Bearer {registered['access_token']}"}
    admin_headers = {"Authorization": f"Bearer {login['access_token']}"}
    search = Mock(return_value="Primary skill: Java; total experience: more than 3 years.\n1. Test Employee")
    agent = Mock(side_effect=AssertionError("database search must not call the AI agent"))
    monkeypatch.setattr(admin, "search_employees_by_primary_skills", search)
    monkeypatch.setattr(admin, "run_agent", agent)
    query = "name of 10 employees whose primary skill is Java and have experience more than 3 years"

    denied = client.post("/api/v1/admin/chat", json={"message": query}, headers=employee_headers)
    assert denied.status_code == 403
    search.assert_not_called()
    response = client.post("/api/v1/admin/chat", json={"message": query}, headers=admin_headers)
    assert response.status_code == 200
    assert "1. Test Employee" in response.json()["answer"]
    search.assert_called_once_with(query)
    agent.assert_not_called()


def test_admin_chat_uses_faiss_profiles_only_for_authorized_admins(monkeypatch, tmp_path):
    client = _client(monkeypatch, tmp_path)
    registered = client.post(
        "/api/v1/auth/register",
        json={"name": "Test Employee", "email": "employee@example.com", "password": "a-very-long-password"},
    ).json()
    auth_store.bootstrap_admin("admin@example.com", "admin-password-is-long", "HR Admin")
    login = client.post("/api/v1/auth/login", json={"email": "admin@example.com", "password": "admin-password-is-long"}).json()
    employee_headers = {"Authorization": f"Bearer {registered['access_token']}"}
    admin_headers = {"Authorization": f"Bearer {login['access_token']}"}
    search = Mock(return_value=[{"employee_code": "ASQ00001", "employee_name": "Test Employee", "primary_skill": "Python"}])
    agent = Mock(return_value={"generated_response": "Test Employee has Python skills."})
    monkeypatch.setattr(admin, "search_employee_profiles_faiss", search)
    monkeypatch.setattr(admin, "run_agent", agent)
    planner = Mock(side_effect=[
        EmployeeSearchPlan(mode="semantic", limit=2),
        EmployeeSearchPlan(mode="clarify", clarification="I cannot reliably apply those filters with semantic search."),
    ])
    monkeypatch.setattr(admin, "plan_employee_search", planner)
    query = "find 2 employees with Python engineering skills"

    denied = client.post("/api/v1/admin/chat", json={"message": query}, headers=employee_headers)
    assert denied.status_code == 403
    search.assert_not_called()
    response = client.post("/api/v1/admin/chat", json={"message": query}, headers=admin_headers)
    assert response.status_code == 200
    assert "approximate, non-exhaustive" in response.json()["answer"]
    assert "Test Employee" in response.json()["answer"]
    search.assert_called_once_with(query, top_k=2)
    assert "Name: Test Employee" in agent.call_args.kwargs["hr_context"][0]
    assert agent.call_args.kwargs["is_admin"] is True

    count = client.post("/api/v1/admin/chat", json={"message": "how many employees have Python skills?"}, headers=admin_headers)
    assert count.status_code == 200
    assert "cannot reliably apply" in count.json()["answer"]
    search.assert_called_once()


def test_admin_chat_uses_validated_plan_for_combined_filters(monkeypatch, tmp_path):
    client = _client(monkeypatch, tmp_path)
    auth_store.bootstrap_admin("admin@example.com", "admin-password-is-long", "HR Admin")
    login = client.post("/api/v1/auth/login", json={"email": "admin@example.com", "password": "admin-password-is-long"}).json()
    headers = {"Authorization": f"Bearer {login['access_token']}"}
    plan = EmployeeSearchPlan.model_validate({
        "mode": "list", "limit": 5,
        "filters": [
            {"field": "location", "op": "eq", "value": "Dublin"},
            {"field": "primary_skill", "op": "eq", "value": "Python"},
            {"field": "total_experience_years", "op": "gt", "value": 2},
        ],
    })
    planner = Mock(return_value=plan)
    execute = Mock(return_value="1. Test Employee")
    semantic = Mock(side_effect=AssertionError("exact filters must not use approximate search"))
    monkeypatch.setattr(admin, "plan_employee_search", planner)
    monkeypatch.setattr(admin, "answer_planned_employee_search", execute)
    monkeypatch.setattr(admin, "search_employee_profiles_faiss", semantic)
    message = "show 5 employees in Dublin with primary skill Python and experience more than 2 years"

    response = client.post("/api/v1/admin/chat", json={"message": message}, headers=headers)

    assert response.status_code == 200
    assert response.json()["answer"] == "1. Test Employee"
    planner.assert_called_once_with(message)
    execute.assert_called_once_with(message, plan)
    semantic.assert_not_called()


@pytest.mark.parametrize("query", ["how many employees have primary skill Python", "how many colleagues have primary skill Python"])
def test_admin_chat_counts_matching_profiles_via_validated_plan(monkeypatch, tmp_path, query):
    client = _client(monkeypatch, tmp_path)
    auth_store.bootstrap_admin("admin@example.com", "admin-password-is-long", "HR Admin")
    login = client.post("/api/v1/auth/login", json={"email": "admin@example.com", "password": "admin-password-is-long"}).json()
    headers = {"Authorization": f"Bearer {login['access_token']}"}
    plan = EmployeeSearchPlan.model_validate({
        "mode": "count", "filters": [{"field": "primary_skill", "op": "eq", "value": "Python"}],
    })
    monkeypatch.setattr(admin, "plan_employee_search", Mock(return_value=plan))
    execute = Mock(return_value="Matching employee profiles: 7.")
    monkeypatch.setattr(admin, "answer_planned_employee_search", execute)
    response = client.post("/api/v1/admin/chat", json={"message": query}, headers=headers)

    assert response.status_code == 200
    assert response.json()["answer"] == "Matching employee profiles: 7."
    execute.assert_called_once_with(query, plan)


@pytest.mark.parametrize("query", ["I need Python developers", "who knows Python?"])
def test_admin_chat_routes_natural_employee_searches(monkeypatch, tmp_path, query):
    client = _client(monkeypatch, tmp_path)
    auth_store.bootstrap_admin("admin@example.com", "admin-password-is-long", "HR Admin")
    login = client.post("/api/v1/auth/login", json={"email": "admin@example.com", "password": "admin-password-is-long"}).json()
    headers = {"Authorization": f"Bearer {login['access_token']}"}
    planner = Mock(return_value=EmployeeSearchPlan(mode="semantic", limit=5))
    search = Mock(return_value=[{"employee_code": "ASQ00001", "employee_name": "Test Employee"}])
    monkeypatch.setattr(admin, "plan_employee_search", planner)
    monkeypatch.setattr(admin, "search_employee_profiles_faiss", search)
    monkeypatch.setattr(admin, "run_agent", Mock(return_value={"generated_response": "Test Employee"}))

    response = client.post("/api/v1/admin/chat", json={"message": query}, headers=headers)

    assert response.status_code == 200
    assert "Test Employee" in response.json()["answer"]
    planner.assert_called_once_with(query)
    search.assert_called_once_with(query, top_k=5)


@pytest.mark.parametrize("followup", ["more", "more than 2 years"])
def test_admin_chat_applies_experience_clarification_to_previous_question(monkeypatch, tmp_path, followup):
    client = _client(monkeypatch, tmp_path)
    auth_store.bootstrap_admin("admin@example.com", "admin-password-is-long", "HR Admin")
    login = client.post("/api/v1/auth/login", json={"email": "admin@example.com", "password": "admin-password-is-long"}).json()
    headers = {"Authorization": f"Bearer {login['access_token']}"}
    search = Mock(return_value="Primary skill: Python; total experience: more than 2 years.\n1. Test Employee")
    monkeypatch.setattr(admin, "search_employees_by_primary_skills", search)
    history = [
        {"role": "user", "text": "give me 5 people which have primary skills as python and have experiace than 2 years"},
        {"role": "assistant", "text": "Please specify whether experience should be more than or less than the number of years."},
    ]

    response = client.post("/api/v1/admin/chat", json={"message": followup, "history": history}, headers=headers)

    assert response.status_code == 200
    assert "1. Test Employee" in response.json()["answer"]
    assert "experience more than 2 years" in search.call_args.args[0]
    assert "primary skills as python" in search.call_args.args[0]


def test_admin_chat_experience_only_uses_exact_search(monkeypatch, tmp_path):
    client = _client(monkeypatch, tmp_path)
    auth_store.bootstrap_admin("admin@example.com", "admin-password-is-long", "HR Admin")
    login = client.post("/api/v1/auth/login", json={"email": "admin@example.com", "password": "admin-password-is-long"}).json()
    headers = {"Authorization": f"Bearer {login['access_token']}"}
    exact = Mock(return_value="Total experience: more than 5 years.\n1. Test Employee (6 years)")
    semantic = Mock(side_effect=AssertionError("numeric filtering must not use FAISS"))
    monkeypatch.setattr(admin, "search_employees_by_experience", exact)
    monkeypatch.setattr(admin, "search_employee_profiles_faiss", semantic)

    response = client.post("/api/v1/admin/chat", json={"message": "i want name of 5 employee exp more than 5 yrs"}, headers=headers)

    assert response.status_code == 200
    assert "Test Employee (6 years)" in response.json()["answer"]
    exact.assert_called_once()
    semantic.assert_not_called()


def test_failed_agent_request_is_saved_for_customer(monkeypatch, tmp_path):
    client = _client(monkeypatch, tmp_path)
    registered = client.post(
        "/api/v1/auth/register",
        json={"name": "Test Customer", "email": "customer@example.com", "password": "a-very-long-password"},
    ).json()
    headers = {"Authorization": f"Bearer {registered['access_token']}"}

    def fail_agent(_query, history=None):
        raise RuntimeError("service unavailable")

    monkeypatch.setattr(customer, "run_agent", fail_agent)

    response = client.post("/api/v1/employee/query", json={"message": "Need HR guidance"}, headers=headers)
    assert response.status_code == 502
    saved = client.get("/api/v1/employee/requests", headers=headers).json()["requests"]
    assert saved[0]["status"] == "failed"
    assert saved[0]["response"] is None


def test_missing_ai_key_returns_configuration_error_without_calling_agent(monkeypatch, tmp_path):
    client = _client(monkeypatch, tmp_path)
    registered = client.post(
        "/api/v1/auth/register",
        json={"name": "Test Customer", "email": "customer@example.com", "password": "a-very-long-password"},
    ).json()
    headers = {"Authorization": f"Bearer {registered['access_token']}"}
    monkeypatch.setattr(settings, "openrouter_api_key", None)
    agent = Mock(side_effect=AssertionError("agent must not run without an API key"))
    monkeypatch.setattr(customer, "run_agent", agent)

    response = client.post("/api/v1/employee/query", json={"message": "Need HR guidance"}, headers=headers)

    assert response.status_code == 503
    assert "not configured" in response.json()["detail"]
    agent.assert_not_called()


def test_application_startup_bootstraps_configured_admin(monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "database_path", tmp_path / "startup.sqlite3")
    monkeypatch.setattr(settings, "admin_email", "admin@example.com")
    monkeypatch.setattr(settings, "admin_password", SecretStr("admin-password-is-long"))
    monkeypatch.setattr(settings, "admin_name", "Support Admin")

    with TestClient(app) as client:
        login = client.post(
            "/api/v1/auth/login",
            json={"email": "admin@example.com", "password": "admin-password-is-long"},
        )
        assert login.status_code == 200
        token = login.json()["access_token"]
        response = client.get("/api/v1/admin/dashboard", headers={"Authorization": f"Bearer {token}"})
        assert response.status_code == 200


def test_response_generation_uses_secret_and_retrieved_context(monkeypatch):
    monkeypatch.setattr(settings, "openrouter_api_key", SecretStr("unit-test-api-key"))
    response = SimpleNamespace(
        raise_for_status=lambda: None,
        json=lambda: {"choices": [{"message": {"content": "Here is a helpful answer."}}]},
    )
    post = Mock(return_value=response)
    monkeypatch.setitem(sys.modules, "requests", SimpleNamespace(post=post))
    generator = importlib.import_module("agent.generation.response")
    monkeypatch.setattr(generator, "requests", SimpleNamespace(post=post))

    answer = generator.generate_response(
        "How do I request annual leave?",
        "benefits_and_leave",
        ["Annual leave requests are submitted through the HR portal."],
    )

    assert answer == "Here is a helpful answer."
    assert post.call_args.kwargs["headers"]["Authorization"] == "Bearer unit-test-api-key"
    prompt = post.call_args.kwargs["json"]["messages"][0]["content"]
    assert "Annual leave requests are submitted through the HR portal." in prompt


def test_registration_validation_and_duplicate_email(monkeypatch, tmp_path):
    client = _client(monkeypatch, tmp_path)
    short_password = client.post(
        "/api/v1/auth/register",
        json={"name": "Test Customer", "email": "new@example.com", "password": "short"},
    )
    assert short_password.status_code == 422

    payload = {"name": "Test Customer", "email": "new@example.com", "password": "a-very-long-password"}
    assert client.post("/api/v1/auth/register", json=payload).status_code == 201
    assert client.post("/api/v1/auth/register", json=payload).status_code == 409
    assert client.post("/api/v1/auth/login", json={"email": payload["email"], "password": "wrong"}).status_code == 401
