from typing import Any

from pydantic import BaseModel, Field, field_validator


class EmployeeSearchRequest(BaseModel):
    query: str = Field(min_length=1, max_length=500)
    top_k: int = Field(default=10, ge=1, le=25)

    @field_validator("query")
    @classmethod
    def strip_query(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Search query cannot be blank.")
        return value


class EmployeeSearchResponse(BaseModel):
    query: str
    results: list[dict[str, Any]]


class EmployeeLookupResponse(BaseModel):
    employee: dict[str, Any]


class EmployeeAgentRequest(BaseModel):
    query: str = Field(min_length=1, max_length=4000)

    @field_validator("query")
    @classmethod
    def strip_query(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Query cannot be blank.")
        return value


class EmployeeAgentResponse(BaseModel):
    answer: str
    employee: dict[str, Any]


class EmployeeAccountLinkRequest(BaseModel):
    user_email: str = Field(min_length=3, max_length=254)
    employee_code: str = Field(min_length=1, max_length=32)

    @field_validator("user_email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        value = value.strip().lower()
        if "@" not in value or any(character.isspace() for character in value):
            raise ValueError("Enter a valid account email.")
        return value

    @field_validator("employee_code")
    @classmethod
    def normalize_employee_code(cls, value: str) -> str:
        value = value.strip().upper()
        if not value:
            raise ValueError("Employee code cannot be blank.")
        return value