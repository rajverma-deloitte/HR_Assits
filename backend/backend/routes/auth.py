from fastapi import APIRouter, Depends, HTTPException, status
from sqlite3 import IntegrityError

from backend.backend import auth_store
from backend.backend.schemas.auth import LoginRequest, RegisterRequest, SessionResponse, UserResponse
from backend.backend.security import bearer_scheme, current_user
from fastapi.security import HTTPAuthorizationCredentials


router = APIRouter(prefix="/auth", tags=["Authentication"])


def _session_response(user: dict) -> dict:
    token, expires_at = auth_store.create_session(user["id"])
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_at": expires_at,
        "user": user,
    }


@router.post("/register", response_model=SessionResponse, status_code=status.HTTP_201_CREATED)
def register(request: RegisterRequest):
    try:
        user = auth_store.create_user(request.email, request.name, request.password)
    except IntegrityError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.")
    return _session_response(user)


@router.post("/login", response_model=SessionResponse)
def login(request: LoginRequest):
    user = auth_store.authenticate(request.email, request.password)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Email or password is incorrect.")
    return _session_response(user)


@router.get("/me", response_model=UserResponse)
def me(user: dict = Depends(current_user)):
    return user


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    _user: dict = Depends(current_user),
):
    auth_store.revoke_session(credentials.credentials)
