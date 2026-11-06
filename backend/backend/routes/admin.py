from fastapi import APIRouter, Depends

from backend.backend.auth_store import dashboard_data
from backend.backend.security import admin_user


router = APIRouter(prefix="/admin", tags=["Administration"])


@router.get("/dashboard")
def dashboard(_user: dict = Depends(admin_user)):
    return dashboard_data()
