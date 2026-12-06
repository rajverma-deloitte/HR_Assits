from fastapi import APIRouter, Depends, HTTPException, status

from agent.retrieval.employee_search import (
    _employee_code_in_query,
    answer_employee_profile_query,
    get_employee_by_id,
    search_similar_employees,
)
from backend.backend import auth_store
from backend.backend.schemas.employee import (
    EmployeeAccountLinkRequest,
    EmployeeAgentRequest,
    EmployeeAgentResponse,
    EmployeeLookupResponse,
    EmployeeSearchRequest,
    EmployeeSearchResponse,
)
from backend.backend.security import admin_user


router = APIRouter(prefix="/admin/employees", tags=["Employee Directory"])


def _database_unavailable(error: Exception) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Employee search is unavailable. Check the PostgreSQL configuration and employee index.",
    )


@router.post("/search", response_model=EmployeeSearchResponse)
def search_employees(request: EmployeeSearchRequest, _user: dict = Depends(admin_user)):
    try:
        results = search_similar_employees(request.query, top_k=request.top_k)
    except (RuntimeError, FileNotFoundError) as error:
        raise _database_unavailable(error) from error
    return {"query": request.query, "results": results}


@router.post("/agent", response_model=EmployeeAgentResponse)
def ask_employee_agent(request: EmployeeAgentRequest, _user: dict = Depends(admin_user)):
    employee_code = _employee_code_in_query(request.query)
    if employee_code is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Include an employee code to retrieve a profile.",
        )
    try:
        employee = get_employee_by_id(employee_code)
    except Exception as error:
        raise _database_unavailable(error) from error
    if employee is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found.")
    return {"answer": answer_employee_profile_query(request.query, employee), "employee": employee}


@router.post("/link")
def link_employee_account(request: EmployeeAccountLinkRequest, _user: dict = Depends(admin_user)):
    try:
        employee = get_employee_by_id(request.employee_code)
    except Exception as error:
        raise _database_unavailable(error) from error
    if employee is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found.")

    try:
        auth_store.link_employee_account(request.user_email, employee["employee_code"])
    except LookupError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(error)) from error
    return {"user_email": request.user_email, "employee_code": employee["employee_code"]}


@router.get("/{employee_code}", response_model=EmployeeLookupResponse)
def lookup_employee(employee_code: str, _user: dict = Depends(admin_user)):
    try:
        employee = get_employee_by_id(employee_code)
    except RuntimeError as error:
        raise _database_unavailable(error) from error
    if employee is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found.")
    return {"employee": employee}