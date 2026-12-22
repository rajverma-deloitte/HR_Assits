import math
import re
from typing import Literal

import requests
from pydantic import BaseModel, ConfigDict, Field, model_validator

from agent.retrieval.employee_search import _connect
from backend.backend.config import settings


TEXT_FIELDS = {
    "employee_code", "employee_name", "designation", "grade", "employment_type",
    "employment_status", "country", "location", "department", "functional_area",
    "L1_business_unit", "L2_service_line", "L3_sub_service_line", "L4_functional_area",
    "primary_skill", "skill_details", "project_details", "reporting_manager_name",
    "resource_manager_name", "functional_manager_name", "date_of_joining",
}
NUMERIC_FIELDS = {"total_experience_years", "job_level_order"}
ALLOWED_FIELDS = TEXT_FIELDS | NUMERIC_FIELDS


class EmployeeFilter(BaseModel):
    model_config = ConfigDict(extra="forbid")

    field: str
    op: Literal["eq", "in", "contains", "gt", "gte", "lt", "lte", "empty"]
    value: str | float | list[str] = ""

    @model_validator(mode="after")
    def validate_filter(self):
        if self.field not in ALLOWED_FIELDS:
            raise ValueError("Unsupported employee field")
        if self.op == "empty":
            # "No value", e.g. an employee with no project allocation.
            if self.field not in TEXT_FIELDS:
                raise ValueError("Invalid empty filter")
            self.value = ""
        elif self.field in NUMERIC_FIELDS:
            if self.op not in {"eq", "gt", "gte", "lt", "lte"} or isinstance(self.value, (str, list)) or not math.isfinite(self.value):
                raise ValueError("Invalid numeric filter")
        elif self.op == "in":
            if not isinstance(self.value, list) or not 1 <= len(self.value) <= 10 or any(not item.strip() or len(item) > 150 for item in self.value):
                raise ValueError("Invalid list filter")
        elif self.op not in {"eq", "contains"} or not isinstance(self.value, str) or not self.value.strip() or len(self.value) > 150:
            raise ValueError("Invalid text filter")
        return self


class EmployeeSearchPlan(BaseModel):
    model_config = ConfigDict(extra="forbid")

    mode: Literal["list", "count", "semantic", "clarify"]
    filters: list[EmployeeFilter] = Field(default_factory=list, max_length=10)
    fields: list[str] = Field(default_factory=list, max_length=10)
    limit: int = Field(default=10, ge=1, le=50)
    clarification: str = Field(default="", max_length=500)

    @model_validator(mode="after")
    def validate_plan(self):
        if any(field not in ALLOWED_FIELDS for field in self.fields):
            raise ValueError("Unsupported output field")
        if self.mode == "semantic" and self.filters:
            raise ValueError("Semantic results cannot enforce exact filters")
        return self


def plan_employee_search(query: str) -> EmployeeSearchPlan:
    if settings.openrouter_api_key is None or not settings.openrouter_api_key.get_secret_value().strip():
        raise RuntimeError("AssistIQ is not configured.")
    prompt = (
        "Convert an authenticated HR administrator's employee search into one JSON object. "
        "Do not produce SQL. Allowed modes: list, count, semantic, clarify. "
        "For list or count, include every explicit condition as an AND filter. "
        "Each filter has field, op, and value. Allowed text fields: " + ", ".join(sorted(TEXT_FIELDS)) +
        ". Allowed numeric fields: " + ", ".join(sorted(NUMERIC_FIELDS)) +
        ". Text operators: eq, in (array of alternatives), contains, empty (the field has no value, e.g. "
        "project_details with op empty and no value means not allocated to any project). "
        "Numeric operators: eq, gt, gte, lt, lte. "
        "Each employee has exactly one primary_skill; multiple alternatives use in. "
        "Use total_experience_years for total experience. Use skill_details only for general skills, not primary skills. "
        "Use list for listing employees and count for counts; limit 1-50, default 10. "
        "Use semantic only for a qualitative search with no exact conditions. "
        "Use clarify for ambiguous comparisons, unsupported fields, OR across different fields, aggregation other than count, "
        "or any condition you cannot represent. Never invent a comparison, value or filter. "
        "fields is a list of requested output fields; limit is the requested number; clarification is a short question. "
        "Return JSON only with keys mode, filters, fields, limit, clarification."
    )
    response = requests.post(
        "https://openrouter.ai/api/v1/chat/completions",
        headers={"Authorization": f"Bearer {settings.openrouter_api_key.get_secret_value()}", "Content-Type": "application/json"},
        json={
            "model": settings.openrouter_model,
            "messages": [{"role": "system", "content": prompt}, {"role": "user", "content": query}],
            "response_format": {"type": "json_object"},
            "temperature": 0,
            "max_tokens": 500,
        },
        timeout=30,
    )
    response.raise_for_status()
    content = response.json()["choices"][0]["message"]["content"]
    return EmployeeSearchPlan.model_validate_json(content)


def answer_planned_employee_search(query: str, plan: EmployeeSearchPlan) -> str:
    if plan.mode not in {"list", "count"}:
        raise ValueError("An exact employee search plan is required")
    normalized = query.casefold()
    if re.search(r"\b(?:salary|compensation|pay|phone|email|address|gender|age|date of birth)\b", normalized):
        return "Those fields are not available in the employee profile search. Please use supported profile fields."
    for condition in plan.filters:
        if condition.op == "empty":
            continue
        values = condition.value if isinstance(condition.value, list) else [condition.value]
        for value in values:
            text = str(int(value)) if isinstance(value, float) and value.is_integer() else str(value)
            if text.casefold() not in normalized:
                return "Please specify the filter values explicitly so the employee search can be verified."
    if re.search(r"\b(?:experience|experiance|experiace|exp|years?|yrs?)\b|[<>]=?", normalized) and not any(
        condition.field == "total_experience_years" for condition in plan.filters
    ):
        return "Please clarify the total-experience comparison before searching."
    if re.search(r"\bprimary\s+skills?\b", normalized) and not any(
        condition.field == "primary_skill" for condition in plan.filters
    ):
        return "Please clarify the primary-skill criteria before searching."
    if not plan.filters and re.search(r"\b(?:with|whose|having|have|has|where|based|in)\b", normalized):
        return "Please clarify the employee search filters before searching."
    comparisons = (
        (r"\b(?:at least|minimum of)\b|>=", "gte"),
        (r"\b(?:at most|no more than)\b|<=", "lte"),
        (r"\b(?:more than|greater than|over|above)\b|(?<![<>=])>(?!=)", "gt"),
        (r"\b(?:less than|fewer than|under|below)\b|(?<![<>=])<(?!=)", "lt"),
    )
    expected = next((operator for pattern, operator in comparisons if re.search(pattern, normalized)), None)
    experience_conditions = [item for item in plan.filters if item.field == "total_experience_years"]
    if expected and not any(item.field in NUMERIC_FIELDS for item in plan.filters):
        return "Please clarify the numeric comparison before searching."
    if expected and len(experience_conditions) == 1 and experience_conditions[0].op != expected:
        return "Please clarify the total-experience comparison before searching."

    clauses = []
    parameters = []
    operators = {"eq": "=", "gt": ">", "gte": ">=", "lt": "<", "lte": "<="}
    for condition in plan.filters:
        parameters.append(condition.field)
        if condition.op == "empty":
            clauses.append("COALESCE(profile->>%s, '') = ''")
        elif condition.field in NUMERIC_FIELDS:
            clauses.append(f"NULLIF(profile->>%s, '')::numeric {operators[condition.op]} %s")
            parameters.append(condition.value)
        elif condition.op == "in":
            clauses.append("lower(profile->>%s) = ANY(%s)")
            parameters.append([value.casefold() for value in condition.value])
        elif condition.op == "contains":
            if condition.field == "skill_details":
                clauses.append(
                    "EXISTS (SELECT 1 FROM regexp_split_to_table(COALESCE(profile->>%s, ''), ';') AS skill "
                    "WHERE lower(trim(split_part(skill, ' (', 1))) = lower(%s))"
                )
            else:
                clauses.append("strpos(lower(COALESCE(profile->>%s, '')), lower(%s)) > 0")
            parameters.append(condition.value)
        else:
            clauses.append("lower(profile->>%s) = lower(%s)")
            parameters.append(condition.value)
    where = " WHERE " + " AND ".join(clauses) if clauses else ""
    with _connect() as connection:
        with connection.cursor() as cursor:
            if plan.mode == "count":
                cursor.execute("SELECT COUNT(*) FROM employee_profiles" + where, parameters)
                return f"Matching employee profiles: {cursor.fetchone()[0]}."
            cursor.execute(
                "SELECT profile FROM employee_profiles" + where +
                " ORDER BY profile->>'employee_name', employee_code LIMIT %s",
                [*parameters, plan.limit],
            )
            profiles = [row[0] for row in cursor.fetchall()]
    if not profiles:
        return "No employee profiles matched the requested filters."
    fields = list(dict.fromkeys(["employee_name", "employee_code", *plan.fields, *[item.field for item in plan.filters]]))
    result = [f"Employee profiles matching the requested filters (up to {plan.limit}):"]
    for index, profile in enumerate(profiles, 1):
        parts = [f"{field.replace('_', ' ')}: {profile[field]}" for field in fields if profile.get(field) not in (None, "")]
        result.append(f"{index}. " + "; ".join(parts))
    return "\n".join(result)