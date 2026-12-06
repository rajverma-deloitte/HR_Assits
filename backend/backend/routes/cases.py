from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status

from backend.backend import case_store
from backend.backend.schemas.case import CaseReplyRequest, CaseResolveRequest
from backend.backend.security import admin_user


router = APIRouter(prefix="/admin/cases", tags=["Escalated cases"])


def _handle(action):
    try:
        return action()
    except case_store.CaseNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from None
    except case_store.CaseStateError as error:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(error)) from None


@router.get("")
def list_cases(
    case_status: Literal["open", "in_progress", "resolved"] | None = Query(default=None, alias="status"),
    _user: dict = Depends(admin_user),
):
    return {"cases": case_store.list_cases(case_status)}


@router.get("/{case_id}")
def get_case(case_id: str, _user: dict = Depends(admin_user)):
    case = case_store.get_case(case_id)
    if case is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Escalated case not found.")
    return case


@router.post("/{case_id}/take")
def take_case(case_id: str, user: dict = Depends(admin_user)):
    return _handle(lambda: case_store.take_case(case_id, user["id"]))


@router.post("/{case_id}/reply")
def reply_to_case(case_id: str, request: CaseReplyRequest, user: dict = Depends(admin_user)):
    return _handle(lambda: case_store.add_reply(case_id, user["id"], request.message))


@router.post("/{case_id}/resolve")
def resolve_case(case_id: str, request: CaseResolveRequest, user: dict = Depends(admin_user)):
    return _handle(lambda: case_store.resolve_case(case_id, user["id"], request.note))
