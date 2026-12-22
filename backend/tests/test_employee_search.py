from types import SimpleNamespace
from unittest.mock import MagicMock, Mock

import pandas as pd
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import SecretStr, ValidationError

from agent.retrieval import admin_employee_query
from agent.retrieval import employee_search
from agent.retrieval.employee_search import prepare_employee_profiles
from backend.backend import auth_store
from backend.backend.routes import customer as customer_routes
from backend.backend.routes import admin as admin_routes
from backend.backend.routes import employees as employee_routes
from backend.backend.security import admin_user, current_user


def _write_dataset(data_dir):
    tables = {
        "employee_master_20000.csv": pd.DataFrame([
            {
                "employee_code": "E001", "employee_name": "Test Employee", "official_email": "person@example.com",
                "designation": "Engineer", "grade": "G5", "date_of_joining": "2020-01-15", "employment_type": "Full-time",
                "employment_status": "Active", "country": "US", "location": "Seattle",
                "L1_business_unit": "Technology", "L2_service_line": "Engineering",
                "L3_sub_service_line": "Cloud", "L4_functional_area": "Platform",
                "department": "Cloud Engineering", "functional_area": "Platform",
                "primary_skill": "Python", "total_experience_years": 5,
                "reporting_manager_code": "E002", "resource_manager_code": "E002",
                "functional_manager_code": "E002",
            },
            {
                "employee_code": "E002", "employee_name": "Test Manager", "official_email": "manager@example.com",
                "designation": "Manager", "grade": "G7", "date_of_joining": "2018-03-01", "employment_type": "Full-time",
                "employment_status": "Active", "country": "US", "location": "Seattle",
                "L1_business_unit": "Technology", "L2_service_line": "Engineering",
                "L3_sub_service_line": "Cloud", "L4_functional_area": "Platform",
                "department": "Cloud Engineering", "functional_area": "Platform",
                "primary_skill": "Leadership", "total_experience_years": 10,
                "reporting_manager_code": "E002", "resource_manager_code": "E002",
                "functional_manager_code": "E002",
            },
        ]),
        "employee_skills.csv": pd.DataFrame([
            {"employee_code": "E001", "skill_name": "Python", "proficiency": "Advanced", "experience_years": 4},
            {"employee_code": "E001", "skill_name": "AWS", "proficiency": "Intermediate", "experience_years": 2},
        ]),
        "employee_project_allocations.csv": pd.DataFrame([
            {"employee_code": "E001", "project_name": "Cloud Migration", "allocation_percentage": 60, "allocation_status": "Active"},
        ]),
        "manager_directory.csv": pd.DataFrame([
            {"employee_code": "E002"},
        ]),
        "organization_hierarchy.csv": pd.DataFrame([
            {"L1_business_unit": "Technology", "L2_service_line": "Engineering", "L3_sub_service_line": "Cloud", "L4_functional_area": "Platform"},
        ]),
        "designation_master.csv": pd.DataFrame([
            {"designation": "Engineer", "grade": "G5", "job_level_order": 5},
            {"designation": "Manager", "grade": "G7", "job_level_order": 7},
        ]),
        "location_master.csv": pd.DataFrame([
            {"country": "US", "city": "Seattle"},
        ]),
    }
    for filename, frame in tables.items():
        frame.to_csv(data_dir / filename, index=False)
    return data_dir


def test_prepare_employee_profiles_joins_all_tables_without_email(tmp_path):
    data_dir = _write_dataset(tmp_path)

    profiles = prepare_employee_profiles(data_dir)

    assert len(profiles) == 2
    employee = profiles.set_index("employee_code").loc["E001"]
    assert employee["job_level_order"] == 5
    assert employee["skill_details"] == "Python (Advanced, 4 years); AWS (Intermediate, 2 years)"
    assert employee["project_details"] == "Cloud Migration (60% allocation, Active)"
    assert employee["is_manager"] == False
    assert employee["reporting_manager_name"] == "Test Manager"
    assert employee["resource_manager_name"] == "Test Manager"
    assert employee["functional_manager_name"] == "Test Manager"
    assert employee["date_of_joining"] == "2020-01-15"
    assert "official_email" not in profiles.columns
    assert "Python" in employee["document"]
    assert "Cloud Migration" in employee["document"]


def test_prepare_employee_profiles_rejects_unmatched_employee_skill(tmp_path):
    data_dir = _write_dataset(tmp_path)
    skills_path = data_dir / "employee_skills.csv"
    skills = pd.read_csv(skills_path)
    skills.loc[0, "employee_code"] = "MISSING"
    skills.to_csv(skills_path, index=False)

    with pytest.raises(ValueError, match="employee_skills.employee_code"):
        prepare_employee_profiles(data_dir)


def test_employee_code_search_uses_exact_database_lookup(monkeypatch):
    expected = {"employee_code": "ASQ00002", "employee_name": "Test Employee"}
    calls = []

    def fetch(employee_code, database_url):
        calls.append((employee_code, database_url))
        return expected

    class NoEmbeddingModel:
        def encode(self, *args, **kwargs):
            raise AssertionError("exact employee lookup must not create an embedding")

    monkeypatch.setattr(employee_search, "get_employee_by_id", fetch)

    results = employee_search.search_similar_employees(
        "Find employee ASQ00002", database_url="postgresql://test", model=NoEmbeddingModel()
    )

    assert results == [{**expected, "score": 1.0}]
    assert calls == [("ASQ00002", "postgresql://test")]


def test_admin_experience_search_uses_exact_filter_and_limit(monkeypatch):
    cursor = MagicMock()
    cursor.fetchall.return_value = [("Test Employee", "5.1")]
    connection = MagicMock()
    connection.__enter__.return_value.cursor.return_value.__enter__.return_value = cursor
    monkeypatch.setattr(employee_search, "_connect", lambda database_url=None: connection)

    answer = employee_search.search_employees_by_experience("i want name of 5 employee exp more than 5 yrs")

    assert "more than 5 years" in answer
    assert "1. Test Employee (5.1 years)" in answer
    sql, parameters = cursor.execute.call_args.args
    assert "::numeric > %s" in sql
    assert parameters == ("5", 5)


def test_experience_search_does_not_ignore_other_filters(monkeypatch):
    connect = Mock(side_effect=AssertionError("unsupported filters must not query the database"))
    monkeypatch.setattr(employee_search, "_connect", connect)
    answer = employee_search.search_employees_by_experience("show 5 employees in London with experience more than 5 years")
    assert "remove other conditions" in answer
    connect.assert_not_called()


def test_faiss_employee_search_indexes_pgvector_and_refreshes(monkeypatch):
    import numpy as np
    from pgvector import Vector

    cursor = MagicMock()
    cursor.fetchone.side_effect = [(2, "revision-1"), (2, "revision-1"), (2, "revision-2")]
    vectors = [("ASQ00001", Vector([1, 0])), ("ASQ00002", Vector([0, 1]))]
    records = [("ASQ00001", {"employee_code": "ASQ00001", "employee_name": "Test Employee"})]
    cursor.fetchall.side_effect = [vectors, records, records, vectors, records]
    connection = MagicMock()
    connection.__enter__.return_value.cursor.return_value.__enter__.return_value = cursor
    monkeypatch.setattr(employee_search, "_connect", lambda database_url=None: connection)
    monkeypatch.setattr(employee_search, "_embedding_model", lambda: SimpleNamespace(
        encode=lambda queries, normalize_embeddings: np.array([[1, 0]], dtype=np.float32),
    ))
    employee_search._employee_faiss_index.cache_clear()
    try:
        for _ in range(3):
            results = employee_search.search_employee_profiles_faiss("find employees with Python skills", top_k=1)
            assert results == [{"employee_code": "ASQ00001", "employee_name": "Test Employee"}]
        index_queries = [call for call in cursor.execute.call_args_list if "SELECT employee_code, embedding" in call.args[0]]
        assert len(index_queries) == 2
    finally:
        employee_search._employee_faiss_index.cache_clear()


def test_admin_primary_skill_search_uses_exact_filters_and_limit(monkeypatch):
    cursor = MagicMock()
    cursor.fetchall.side_effect = [[("Java",), ("JavaScript",), ("Spring Boot",)], [("Employee One",), ("Employee Two",)]]
    connection = MagicMock()
    connection.__enter__.return_value.cursor.return_value.__enter__.return_value = cursor
    monkeypatch.setattr(employee_search, "_connect", lambda database_url=None: connection)

    answer = employee_search.search_employees_by_primary_skills(
        "i wanted to name of 10 employee whose primary skills is java spring boot and have experiance more than 3 years"
    )

    assert "Primary skill: Spring Boot or Java" in answer
    assert "more than 3 years" in answer
    assert "1. Employee One\n2. Employee Two" in answer
    sql, parameters = cursor.execute.call_args_list[1].args
    assert "::numeric > %s" in sql
    assert parameters == (["spring boot", "java"], "3", 10)


def test_admin_primary_skill_search_rejects_unsupported_filters(monkeypatch):
    connect = Mock(side_effect=AssertionError("unsupported filters must not query the database"))
    monkeypatch.setattr(employee_search, "_connect", connect)

    answer = employee_search.search_employees_by_primary_skills(
        "show 10 employees in London whose primary skill is Java and have experience more than 3 years"
    )

    assert "remove other conditions" in answer
    connect.assert_not_called()


def test_admin_primary_skill_search_reports_no_matches(monkeypatch):
    cursor = MagicMock()
    cursor.fetchall.side_effect = [[("Java",)], []]
    connection = MagicMock()
    connection.__enter__.return_value.cursor.return_value.__enter__.return_value = cursor
    monkeypatch.setattr(employee_search, "_connect", lambda database_url=None: connection)

    answer = employee_search.search_employees_by_primary_skills(
        "show 10 employees whose primary skill is Java and have experience more than 3 years"
    )

    assert answer.startswith("No employees found.")
    assert "more than 3 years" in answer


def test_primary_skill_search_accepts_people_without_experience(monkeypatch):
    cursor = MagicMock()
    cursor.fetchall.side_effect = [[("Python",), ("Java",)], [("Employee One",)]]
    connection = MagicMock()
    connection.__enter__.return_value.cursor.return_value.__enter__.return_value = cursor
    monkeypatch.setattr(employee_search, "_connect", lambda database_url=None: connection)

    answer = employee_search.search_employees_by_primary_skills("give me 5 people which have primary skills as python")

    assert "Primary skill: Python" in answer
    assert "1. Employee One" in answer
    sql, parameters = cursor.execute.call_args_list[1].args
    assert "total_experience_years" not in sql
    assert parameters == (["python"], 5)


def test_primary_skill_search_asks_about_ambiguous_experience(monkeypatch):
    connect = Mock(side_effect=AssertionError("ambiguous comparison must not query the database"))
    monkeypatch.setattr(employee_search, "_connect", connect)

    answer = employee_search.search_employees_by_primary_skills(
        "give me 5 people which have primary skills as python and have experiace than 2 years"
    )

    assert "more than or less than" in answer
    connect.assert_not_called()


def test_planned_employee_search_applies_parameterized_filters(monkeypatch):
    cursor = MagicMock()
    cursor.fetchall.return_value = [({
        "employee_code": "ASQ00001", "employee_name": "Test Employee",
        "primary_skill": "Python", "location": "Dublin", "total_experience_years": 4,
    },)]
    connection = MagicMock()
    connection.__enter__.return_value.cursor.return_value.__enter__.return_value = cursor
    monkeypatch.setattr(admin_employee_query, "_connect", lambda: connection)
    plan = admin_employee_query.EmployeeSearchPlan.model_validate({
        "mode": "list", "limit": 5,
        "filters": [
            {"field": "location", "op": "eq", "value": "Dublin"},
            {"field": "primary_skill", "op": "eq", "value": "Python"},
            {"field": "total_experience_years", "op": "gt", "value": 2},
        ],
    })

    answer = admin_employee_query.answer_planned_employee_search(
        "show 5 employees in Dublin with primary skill Python and experience more than 2 years", plan,
    )

    assert "Test Employee" in answer
    sql, parameters = cursor.execute.call_args.args
    assert "Dublin" not in sql and "Python" not in sql
    assert parameters == ["location", "Dublin", "primary_skill", "Python", "total_experience_years", 2.0, 5]
    assert "::numeric > %s" in sql


def _name_lookup_connection(monkeypatch, profiles):
    cursor = MagicMock()
    cursor.fetchall.return_value = [(profile,) for profile in profiles]
    connection = MagicMock()
    connection.__enter__.return_value.cursor.return_value.__enter__.return_value = cursor
    monkeypatch.setattr(employee_search, "_connect", lambda: connection)
    monkeypatch.setattr(employee_search, "_employee_names", lambda: ("Ishaan Gupta", "Ishaan Rao", "Meera Patel"))
    return cursor


def test_name_lookup_answers_when_the_name_is_unique(monkeypatch):
    cursor = _name_lookup_connection(monkeypatch, [
        {"employee_code": "ASQ00011", "employee_name": "Meera Patel", "date_of_joining": "2019-02-24"},
    ])

    answer = employee_search.answer_employee_name_query("date of joining for Meera Patel")

    assert answer == "Date of joining: 2019-02-24"
    assert cursor.execute.call_args.args[1] == ("Meera Patel",)


def test_name_lookup_lists_candidates_when_the_name_is_shared(monkeypatch):
    cursor = _name_lookup_connection(monkeypatch, [
        {"employee_code": "ASQ00014", "employee_name": "Ishaan Gupta", "designation": "Senior Analyst", "location": "Chennai"},
        {"employee_code": "ASQ00248", "employee_name": "Ishaan Gupta", "designation": "Manager", "location": "Dublin"},
    ])

    full_name = employee_search.answer_employee_name_query("date of joining for the Ishaan Gupta")
    first_name = employee_search.answer_employee_name_query("date of joining of ishaan")

    assert "2 employees are named Ishaan Gupta" in full_name
    assert "ASQ00014 - Ishaan Gupta (Senior Analyst, Chennai)" in full_name
    assert "whose first name is Ishaan" not in first_name
    assert "2 employees have the first name Ishaan. Please give the full name or the employee code." == first_name
    assert cursor.execute.call_args.args[1] == ("Ishaan %",)
    assert employee_search.answer_employee_name_query("what is the leave policy") is None


def test_planned_employee_search_supports_employees_without_a_value(monkeypatch):
    cursor = MagicMock()
    cursor.fetchall.return_value = [({"employee_code": "ASQ00011", "employee_name": "Meera Patel", "primary_skill": "Java"},)]
    connection = MagicMock()
    connection.__enter__.return_value.cursor.return_value.__enter__.return_value = cursor
    monkeypatch.setattr(admin_employee_query, "_connect", lambda: connection)
    plan = admin_employee_query.EmployeeSearchPlan.model_validate({
        "mode": "list", "limit": 3,
        "filters": [
            {"field": "primary_skill", "op": "eq", "value": "java"},
            {"field": "total_experience_years", "op": "gt", "value": 2},
            {"field": "project_details", "op": "empty"},
        ],
    })

    answer = admin_employee_query.answer_planned_employee_search(
        "name of 3 employee whose primary skills is java and have more than 2 years of experience and not allocated to project", plan,
    )

    assert "Meera Patel" in answer
    sql, parameters = cursor.execute.call_args.args
    assert "COALESCE(profile->>%s, '') = ''" in sql
    assert parameters == ["primary_skill", "java", "total_experience_years", 2.0, "project_details", 3]
    with pytest.raises(ValidationError):
        admin_employee_query.EmployeeSearchPlan.model_validate({
            "mode": "list", "filters": [{"field": "total_experience_years", "op": "empty"}],
        })


def test_planned_employee_search_rejects_unsafe_or_invented_filters(monkeypatch):
    with pytest.raises(ValidationError):
        admin_employee_query.EmployeeSearchPlan.model_validate({
            "mode": "list", "filters": [{"field": "name) OR TRUE --", "op": "eq", "value": "x"}],
        })
    with pytest.raises(ValidationError):
        admin_employee_query.EmployeeSearchPlan.model_validate({
            "mode": "list", "filters": [{"field": "total_experience_years", "op": "contains", "value": "2"}],
        })
    connect = Mock(side_effect=AssertionError("unverified plans must not reach the database"))
    monkeypatch.setattr(admin_employee_query, "_connect", connect)
    wrong_comparison = admin_employee_query.EmployeeSearchPlan.model_validate({
        "mode": "list", "filters": [{"field": "total_experience_years", "op": "gte", "value": 2}],
    })
    assert "clarify" in admin_employee_query.answer_planned_employee_search(
        "employees with experience more than 2 years", wrong_comparison,
    ).lower()
    missing_skill = admin_employee_query.EmployeeSearchPlan(mode="list")
    assert "primary-skill" in admin_employee_query.answer_planned_employee_search(
        "5 people with primary skill Python", missing_skill,
    )
    assert "clarify" in admin_employee_query.answer_planned_employee_search(
        "how many employees have Python skills", missing_skill,
    ).lower()
    assert "not available" in admin_employee_query.answer_planned_employee_search(
        "employees with salary more than 2", missing_skill,
    )
    connect.assert_not_called()


def test_planned_employee_count_matches_whole_skill_name(monkeypatch):
    cursor = MagicMock()
    cursor.fetchone.return_value = (7,)
    connection = MagicMock()
    connection.__enter__.return_value.cursor.return_value.__enter__.return_value = cursor
    monkeypatch.setattr(admin_employee_query, "_connect", lambda: connection)
    plan = admin_employee_query.EmployeeSearchPlan.model_validate({
        "mode": "count", "filters": [{"field": "skill_details", "op": "contains", "value": "Java"}],
    })

    answer = admin_employee_query.answer_planned_employee_search("how many employees have Java skills", plan)

    assert answer == "Matching employee profiles: 7."
    sql, parameters = cursor.execute.call_args.args
    assert "regexp_split_to_table" in sql and "split_part" in sql
    assert parameters == ["skill_details", "Java"]


def test_employee_search_planner_validates_model_response(monkeypatch):
    response = SimpleNamespace(
        raise_for_status=lambda: None,
        json=lambda: {"choices": [{"message": {"content": '{"mode":"list","filters":[{"field":"primary_skill","op":"eq","value":"Python"}],"fields":[],"limit":5,"clarification":""}'}}]},
    )
    post = Mock(return_value=response)
    monkeypatch.setattr(admin_employee_query.requests, "post", post)
    monkeypatch.setattr(admin_employee_query.settings, "openrouter_api_key", SecretStr("test-key"))

    plan = admin_employee_query.plan_employee_search("show 5 people with primary skill Python")

    assert plan.mode == "list" and plan.limit == 5
    assert plan.filters[0].field == "primary_skill"
    assert post.call_args.kwargs["json"]["response_format"] == {"type": "json_object"}
    assert post.call_args.kwargs["json"]["messages"][-1]["content"] == "show 5 people with primary skill Python"


def test_faiss_profile_field_matching_uses_only_the_supplied_profile(monkeypatch):
    import faiss
    import numpy as np

    fields = (
        ("Reporting manager", "reporting_manager_name", "manager"),
        ("Reporting manager", "reporting_manager_name", "supervisor"),
        ("Location", "location", "location"),
    )
    index = faiss.IndexFlatIP(2)
    index.add(np.asarray([[1, 0], [1, 0], [0, 1]], dtype=np.float32))

    class TestModel:
        def encode(self, queries, normalize_embeddings):
            if "unclear" in queries[0]:
                return np.asarray([[0.7, 0.7]], dtype=np.float32)
            return np.asarray([[1, 0]], dtype=np.float32)

    monkeypatch.setattr(employee_search, "SEMANTIC_PROFILE_FIELDS", fields)
    monkeypatch.setattr(employee_search, "_profile_field_index", lambda: (TestModel(), index))
    profile = {"employee_code": "ASQ00002", "reporting_manager_name": "Test Manager", "location": "Dublin"}

    assert employee_search.answer_employee_profile_query("who supervises ASQ00002", profile) == (
        "Reporting manager: Test Manager"
    )
    assert "specify" in employee_search.answer_employee_profile_query("unclear question for ASQ00002", profile)


def test_faiss_profile_field_matching_handles_unavailable_model(monkeypatch):
    monkeypatch.setattr(employee_search, "_profile_field_index", Mock(side_effect=RuntimeError("model unavailable")))
    profile = {"employee_code": "ASQ00002", "location": "Dublin"}

    assert "specify" in employee_search.answer_employee_profile_query("unrecognized question ASQ00002", profile)
    assert employee_search.answer_employee_profile_query("location ASQ00002", profile) == "Location: Dublin"


def test_employee_search_endpoint_is_admin_only(monkeypatch):
    app = FastAPI()
    app.include_router(employee_routes.router, prefix="/api/v1")
    app.dependency_overrides[current_user] = lambda: {"id": "admin-id", "role": "admin"}
    monkeypatch.setattr(
        employee_routes,
        "search_similar_employees",
        lambda query, top_k: [{"employee_code": "ASQ00002", "employee_name": "Test Employee", "score": 0.9}],
    )

    response = TestClient(app).post(
        "/api/v1/admin/employees/search",
        json={"query": "PostgreSQL engineer", "top_k": 5},
    )

    assert response.status_code == 200
    assert response.json()["results"][0]["employee_code"] == "ASQ00002"


def test_employee_search_endpoint_rejects_customer_user(monkeypatch):
    app = FastAPI()
    app.include_router(employee_routes.router, prefix="/api/v1")
    app.dependency_overrides[current_user] = lambda: {"id": "customer-id", "role": "customer"}
    search = Mock()
    monkeypatch.setattr(employee_routes, "search_similar_employees", search)

    response = TestClient(app).post(
        "/api/v1/admin/employees/search",
        json={"query": "PostgreSQL engineer", "top_k": 5},
    )

    assert response.status_code == 403
    search.assert_not_called()


def test_admin_employee_agent_returns_requested_profile(monkeypatch):
    app = FastAPI()
    app.include_router(employee_routes.router, prefix="/api/v1")
    app.dependency_overrides[admin_user] = lambda: {"id": "admin-id", "role": "admin"}
    employee = {
        "employee_code": "ASQ00009",
        "employee_name": "Pooja Mishra",
        "designation": "Senior Consultant",
        "grade": "L4",
        "employment_type": "Full-time",
        "employment_status": "Active",
        "country": "India",
        "location": "Jaipur",
        "L1_business_unit": "Technology",
        "L2_service_line": "Enterprise Applications",
        "L3_sub_service_line": "Business Applications",
        "L4_functional_area": "ERP Consulting",
        "department": "Enterprise Applications",
        "primary_skill": "Power BI",
        "skill_details": "Power BI; Selenium; Salesforce; Leadership",
        "total_experience_years": 4.7,
        "project_details": "Enterprise AI Platform (75% allocation, Active)",
        "is_manager": False,
    }
    lookup = Mock(return_value=employee)
    monkeypatch.setattr(employee_routes, "get_employee_by_id", lookup)

    response = TestClient(app).post(
        "/api/v1/admin/employees/agent",
        json={"query": "employee_name for ASQ00009"},
    )

    assert response.status_code == 200
    assert response.json()["employee"] == employee
    assert response.json()["answer"] == "Employee name: Pooja Mishra"
    lookup.assert_called_once_with("ASQ00009")


def test_admin_employee_agent_returns_only_requested_fields(monkeypatch):
    app = FastAPI()
    app.include_router(employee_routes.router, prefix="/api/v1")
    app.dependency_overrides[admin_user] = lambda: {"id": "admin-id", "role": "admin"}
    employee = {
        "employee_code": "ASQ00002", "employee_name": "Rohan Singh",
        "location": "Dublin", "country": "Ireland", "designation": "Senior Analyst",
        "reporting_manager_name": "Test Manager", "reporting_manager_code": "ASQ15304",
    }
    monkeypatch.setattr(employee_routes, "get_employee_by_id", lambda employee_code: employee)
    client = TestClient(app)

    location = client.post("/api/v1/admin/employees/agent", json={"query": "location of employee code ASQ00002"})
    manager = client.post("/api/v1/admin/employees/agent", json={"query": "reporting_manager_name of ASQ00002"})
    manager_code = client.post("/api/v1/admin/employees/agent", json={"query": "reporting manager code for ASQ00002"})
    multiple = client.post("/api/v1/admin/employees/agent", json={"query": "location and country for ASQ00002"})
    missing = client.post("/api/v1/admin/employees/agent", json={"query": "salary of ASQ00002"})
    unknown = client.post("/api/v1/admin/employees/agent", json={"query": "what is the phone number of ASQ00002?"})
    full = client.post("/api/v1/admin/employees/agent", json={"query": "show all details for ASQ00002"})

    assert location.json()["answer"] == "Location: Dublin"
    assert manager.json()["answer"] == "Reporting manager name: Test Manager"
    assert manager_code.json()["answer"] == "Reporting manager code: ASQ15304"
    assert multiple.json()["answer"] == "Location: Dublin\nCountry: Ireland"
    assert "column heading" in missing.json()["answer"]
    assert "specify" in unknown.json()["answer"]
    assert "column heading" in full.json()["answer"]


def test_customer_employee_agent_is_limited_to_own_profile(monkeypatch):
    app = FastAPI()
    app.include_router(customer_routes.router, prefix="/api/v1")
    app.dependency_overrides[current_user] = lambda: {
        "id": "employee-user",
        "email": "employee9@assistiq.example",
        "role": "customer",
    }
    employee = {
        "employee_code": "ASQ00009",
        "employee_name": "Pooja Mishra",
        "designation": "Senior Consultant",
        "location": "Jaipur",
    }
    monkeypatch.setattr(customer_routes, "get_employee_for_email", lambda email: employee)
    monkeypatch.setattr(customer_routes.auth_store, "get_linked_employee_code", lambda user_id: None)
    monkeypatch.setattr(customer_routes.auth_store, "create_customer_query", lambda user_id, query: "request-id")
    monkeypatch.setattr(customer_routes.auth_store, "complete_customer_query", Mock())
    client = TestClient(app)

    own_profile = client.post(
        "/api/v1/customer/query",
        json={"message": "What is my employee code?"},
    )
    another_profile = client.post(
        "/api/v1/customer/query",
        json={"message": "Show details for ASQ00010"},
    )
    own_location = client.post(
        "/api/v1/customer/query", json={"message": "location of employee code ASQ00009"},
    )
    another_location = client.post(
        "/api/v1/customer/query", json={"message": "location of ASQ00010"},
    )
    full_profile = client.post(
        "/api/v1/customer/query", json={"message": "show my employee profile"},
    )

    assert own_profile.status_code == 200
    assert own_profile.json()["generated_response"] == "Employee code: ASQ00009"
    assert another_profile.status_code == 403
    assert own_location.json()["generated_response"] == "Location: Jaipur"
    assert another_location.status_code == 403
    assert "column heading" in full_profile.json()["generated_response"]


def test_follow_up_questions_reuse_employee_code_from_history(monkeypatch):
    app = FastAPI()
    app.include_router(customer_routes.router, prefix="/api/v1")
    app.dependency_overrides[current_user] = lambda: {
        "id": "employee-user", "email": "employee9@assistiq.example", "role": "customer",
    }
    profile = {
        "employee_code": "ASQ00009", "department": "Enterprise Applications", "reporting_manager_name": "Ravi Kumar",
    }
    monkeypatch.setattr(customer_routes.auth_store, "get_linked_employee_code", lambda user_id: "ASQ00009")
    monkeypatch.setattr(customer_routes, "get_employee_by_id", lambda employee_code: profile)
    monkeypatch.setattr(customer_routes.auth_store, "create_customer_query", lambda user_id, query: "request-id")
    monkeypatch.setattr(customer_routes.auth_store, "complete_customer_query", Mock())
    monkeypatch.setattr(customer_routes, "run_agent", Mock(side_effect=AssertionError("must not use the knowledge base")))
    history = [
        {"role": "user", "text": "ASQ00009 his department"},
        {"role": "assistant", "text": "Department: Enterprise Applications"},
    ]
    client = TestClient(app)

    follow_up = client.post("/api/v1/employee/query", json={"message": "his reporting manager", "history": history})
    other_employee = client.post("/api/v1/employee/query", json={
        "message": "his department", "history": [{"role": "user", "text": "ASQ00010 name"}],
    })

    assert follow_up.json()["generated_response"] == "Reporting manager: Ravi Kumar"
    assert other_employee.status_code == 403


def test_admin_follow_up_questions_reuse_employee_code_from_history(monkeypatch):
    app = FastAPI()
    app.include_router(admin_routes.router, prefix="/api/v1")
    app.dependency_overrides[admin_user] = lambda: {"id": "admin", "role": "admin"}
    profile = {"employee_code": "ASQ00022", "reporting_manager_name": "Ravi Kumar"}
    monkeypatch.setattr(employee_routes, "get_employee_by_id", lambda employee_code: profile)

    response = TestClient(app).post("/api/v1/admin/chat", json={
        "message": "his reporting manager",
        "history": [{"role": "user", "text": "ASQ00022 name"}, {"role": "assistant", "text": "Name: Krishna Khan"}],
    })

    assert response.json()["answer"] == "Reporting manager: Ravi Kumar"


@pytest.mark.parametrize("message", [
    "What is my employee ID?",
    "What is my ID?",
    "What is the employee ID?",
    "What is my employee number?",
    "employee ID ASQ00009",
])
def test_employee_id_queries_return_only_own_employee_code(monkeypatch, message):
    app = FastAPI()
    app.include_router(customer_routes.router, prefix="/api/v1")
    app.dependency_overrides[current_user] = lambda: {
        "id": "employee-user", "email": "employee9@assistiq.example", "role": "customer",
    }
    profile = {"employee_code": "ASQ00009", "employee_name": "Pooja Mishra"}
    monkeypatch.setattr(customer_routes.auth_store, "get_linked_employee_code", lambda user_id: "ASQ00009")
    monkeypatch.setattr(customer_routes, "get_employee_by_id", lambda employee_code: profile)
    monkeypatch.setattr(customer_routes.auth_store, "create_customer_query", lambda user_id, query: "request-id")
    monkeypatch.setattr(customer_routes.auth_store, "complete_customer_query", Mock())
    agent = Mock(side_effect=AssertionError("employee ID lookup must not call the AI agent"))
    monkeypatch.setattr(customer_routes, "run_agent", agent)

    response = TestClient(app).post("/api/v1/employee/query", json={"message": message})

    assert response.status_code == 200
    assert response.json()["generated_response"] == "Employee code: ASQ00009"
    agent.assert_not_called()

    other = TestClient(app).post("/api/v1/employee/query", json={"message": "employee ID ASQ00010"})
    assert other.status_code == 403


@pytest.mark.parametrize(("project_details", "expected"), [
    ("Finance Automation (25% allocation, Active)", "Projects: Finance Automation (25% allocation, Active)"),
    ("", "Projects: No project allocated."),
])
@pytest.mark.parametrize("message", ["what is my project name", "my project allocation"])
def test_own_project_questions_answer_from_profile_without_the_model(monkeypatch, message, project_details, expected):
    app = FastAPI()
    app.include_router(customer_routes.router, prefix="/api/v1")
    app.dependency_overrides[current_user] = lambda: {"id": "employee-user", "email": "e@example.com", "role": "customer"}
    employee = {"employee_code": "ASQ00011", "employee_name": "Meera Patel", "project_details": project_details}
    monkeypatch.setattr(customer_routes.auth_store, "get_linked_employee_code", lambda user_id: "ASQ00011")
    monkeypatch.setattr(customer_routes, "get_employee_by_id", lambda employee_code: employee)
    monkeypatch.setattr(customer_routes.auth_store, "create_customer_query", lambda user_id, query: "request-id")
    monkeypatch.setattr(customer_routes.auth_store, "complete_customer_query", Mock())
    monkeypatch.setattr(customer_routes, "run_agent", Mock(side_effect=AssertionError("must not call the model")))

    response = TestClient(app).post("/api/v1/employee/query", json={"message": message})

    assert response.json()["generated_response"] == expected


def test_customer_personal_data_query_uses_only_authenticated_profile(monkeypatch):
    app = FastAPI()
    app.include_router(customer_routes.router, prefix="/api/v1")
    app.dependency_overrides[current_user] = lambda: {
        "id": "employee-user",
        "email": "employee9@assistiq.example",
        "role": "customer",
    }
    employee = {
        "employee_code": "ASQ00009",
        "employee_name": "Pooja Mishra",
        "location": "Jaipur",
        "country": "India",
        "reporting_manager_name": "Ravi Kumar",
    }
    monkeypatch.setattr(customer_routes.auth_store, "get_linked_employee_code", lambda user_id: "ASQ00009")
    monkeypatch.setattr(customer_routes, "get_employee_by_id", lambda employee_code: employee)
    monkeypatch.setattr(customer_routes.settings, "openrouter_api_key", SecretStr("test-key"))
    monkeypatch.setattr(customer_routes.auth_store, "create_customer_query", lambda user_id, query: "request-id")
    monkeypatch.setattr(customer_routes.auth_store, "complete_customer_query", Mock())
    agent = Mock(return_value={
        "employee_query": "who is my current manager",
        "intent": {"intent": "employee_profile"},
        "hr_context": [],
        "generated_response": "Your reporting manager is Ravi Kumar.",
        "escalation": {"decision": "HANDLE_AUTOMATICALLY"},
    })
    monkeypatch.setattr(customer_routes, "run_agent", agent)

    response = TestClient(app).post(
        "/api/v1/employee/query",
        json={"message": "who is my current manager"},
    )

    assert response.status_code == 200
    assert response.json()["generated_response"] == "Your reporting manager is Ravi Kumar."
    assert "Reporting manager: Ravi Kumar" in agent.call_args.kwargs["hr_context"][0]
    assert agent.call_args.args[0] == "who is my current manager"


def test_employee_data_query_detection_does_not_capture_general_payroll_help():
    assert customer_routes._requests_own_employee_data("my current location")
    assert customer_routes._requests_own_employee_data("who is my current manager")
    assert not customer_routes._requests_own_employee_data("I need help with payroll")


def test_customer_uses_admin_link_when_login_email_differs(monkeypatch):
    app = FastAPI()
    app.include_router(customer_routes.router, prefix="/api/v1")
    app.dependency_overrides[current_user] = lambda: {
        "id": "employee-user",
        "email": "diya.user@example.com",
        "role": "customer",
    }
    employee = {
        "employee_code": "ASQ00001",
        "employee_name": "Diya Verma",
        "designation": "Consultant",
    }
    monkeypatch.setattr(customer_routes.auth_store, "get_linked_employee_code", lambda user_id: "ASQ00001")
    monkeypatch.setattr(customer_routes, "get_employee_by_id", lambda employee_code: employee)
    email_lookup = Mock(side_effect=AssertionError("linked accounts must not use email fallback"))
    monkeypatch.setattr(customer_routes, "get_employee_for_email", email_lookup)
    monkeypatch.setattr(customer_routes.auth_store, "create_customer_query", lambda user_id, query: "request-id")
    monkeypatch.setattr(customer_routes.auth_store, "complete_customer_query", Mock())

    response = TestClient(app).post(
        "/api/v1/customer/query",
        json={"message": "What is my employee code?"},
    )

    assert response.status_code == 200
    assert "Employee code: ASQ00001" in response.json()["generated_response"]
    email_lookup.assert_not_called()


def test_employee_self_profile_endpoint_returns_only_linked_record(monkeypatch):
    app = FastAPI()
    app.include_router(customer_routes.router, prefix="/api/v1")
    app.dependency_overrides[current_user] = lambda: {
        "id": "employee-user",
        "email": "diya.user@example.com",
        "role": "customer",
    }
    employee = {
        "employee_code": "ASQ00001",
        "employee_name": "Diya Verma",
        "designation": "Consultant",
    }
    monkeypatch.setattr(customer_routes.auth_store, "get_linked_employee_code", lambda user_id: "ASQ00001")
    lookup = Mock(return_value=employee)
    monkeypatch.setattr(customer_routes, "get_employee_by_id", lookup)

    response = TestClient(app).get("/api/v1/employee/me")

    assert response.status_code == 200
    assert response.json() == {"employee": employee}
    lookup.assert_called_once_with("ASQ00001")


def test_employee_account_link_is_persisted_and_unique(monkeypatch, tmp_path):
    monkeypatch.setattr(auth_store.settings, "database_path", tmp_path / "links.sqlite3")
    auth_store.initialize_database()
    first_user = auth_store.create_user(
        "diya.user@example.com", "Diya Verma", "a-very-long-password"
    )
    second_user = auth_store.create_user(
        "another.user@example.com", "Another User", "another-long-password"
    )

    auth_store.link_employee_account(first_user["email"], "asq00001")

    assert auth_store.get_linked_employee_code(first_user["id"]) == "ASQ00001"
    with pytest.raises(ValueError, match="already linked"):
        auth_store.link_employee_account(second_user["email"], "ASQ00001")


def test_admin_can_link_a_customer_account_to_an_employee(monkeypatch):
    app = FastAPI()
    app.include_router(employee_routes.router, prefix="/api/v1")
    app.dependency_overrides[admin_user] = lambda: {"id": "admin-id", "role": "admin"}
    monkeypatch.setattr(
        employee_routes,
        "get_employee_by_id",
        lambda employee_code: {"employee_code": employee_code.upper()},
    )
    link = Mock()
    monkeypatch.setattr(employee_routes.auth_store, "link_employee_account", link)

    response = TestClient(app).post(
        "/api/v1/admin/employees/link",
        json={"user_email": "diya.user@example.com", "employee_code": "asq00001"},
    )

    assert response.status_code == 200
    assert response.json() == {
        "user_email": "diya.user@example.com",
        "employee_code": "ASQ00001",
    }
    link.assert_called_once_with("diya.user@example.com", "ASQ00001")


def test_customer_cannot_link_employee_accounts(monkeypatch):
    app = FastAPI()
    app.include_router(employee_routes.router, prefix="/api/v1")
    app.dependency_overrides[current_user] = lambda: {"id": "customer-id", "role": "customer"}
    lookup = Mock()
    link = Mock()
    monkeypatch.setattr(employee_routes, "get_employee_by_id", lookup)
    monkeypatch.setattr(employee_routes.auth_store, "link_employee_account", link)

    response = TestClient(app).post(
        "/api/v1/admin/employees/link",
        json={"user_email": "diya.user@example.com", "employee_code": "ASQ00001"},
    )

    assert response.status_code == 403
    lookup.assert_not_called()
    link.assert_not_called()