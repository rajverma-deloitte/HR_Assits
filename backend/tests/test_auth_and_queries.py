import importlib
import sys
from types import SimpleNamespace
from unittest.mock import Mock

from fastapi.testclient import TestClient
from pydantic import SecretStr

from backend.backend import auth_store
from backend.backend.config import Settings, settings
from backend.backend.main import app
from backend.backend.routes import customer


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
            "customer_query": query,
            "intent": {"intent": "Delivery"},
            "historical_context": [],
            "generated_response": "I can help track that.",
            "escalation": {"decision": "NO_ESCALATION"},
        },
    )
    response = client.post(
        "/api/v1/customer/query", json={"message": "Where is my order?"}, headers=headers
    )
    assert response.status_code == 200
    assert response.json()["generated_response"] == "I can help track that."
    saved = client.get("/api/v1/customer/queries", headers=headers).json()["queries"]
    assert len(saved) == 1
    assert saved[0]["query"] == "Where is my order?"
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
    assert dashboard.json()["recent"][0]["query"] == "Where is my order?"
    assert client.get("/api/v1/customer/queries", headers=admin_headers).status_code == 403

    assert client.post("/api/v1/auth/logout", headers=headers).status_code == 204
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 401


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

    response = client.post("/api/v1/customer/query", json={"message": "Need help"}, headers=headers)
    assert response.status_code == 502
    saved = client.get("/api/v1/customer/queries", headers=headers).json()["queries"]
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

    response = client.post("/api/v1/customer/query", json={"message": "Need help"}, headers=headers)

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
        "Where is my order?",
        "delivery_issue",
        [{
            "customer_query": "My delivery is late.",
            "support_response": "Check the tracking page.",
            "similarity": 0.83,
        }],
    )

    assert answer == "Here is a helpful answer."
    assert post.call_args.kwargs["headers"]["Authorization"] == "Bearer unit-test-api-key"
    prompt = post.call_args.kwargs["json"]["messages"][0]["content"]
    assert "My delivery is late." in prompt
    assert "Check the tracking page." in prompt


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
