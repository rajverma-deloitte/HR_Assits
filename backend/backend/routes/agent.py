from fastapi import APIRouter, Depends

from backend.backend.routes.customer import submit_query
from backend.backend.schemas.agent import AgentRequest
from backend.backend.security import current_user


router = APIRouter(tags=["Employee HR"])


@router.post("/")
def agent(request: AgentRequest, user: dict = Depends(current_user)):
    return submit_query(request, user)