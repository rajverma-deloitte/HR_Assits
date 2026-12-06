from contextlib import asynccontextmanager
from collections.abc import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.backend.auth_store import bootstrap_admin, initialize_database
from backend.backend.config import settings
from backend.backend.routes.admin import router as admin_router
from backend.backend.routes.auth import router as auth_router
from backend.backend.routes.cases import router as cases_router
from backend.backend.routes.customer import router as customer_router
from backend.backend.routes.health import router as health_router
from backend.backend.routes.agent import router as agent_router
from backend.backend.routes.employees import router as employee_router


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    initialize_database()
    admin_password = settings.admin_password.get_secret_value() if settings.admin_password else None
    bootstrap_admin(settings.admin_email, admin_password, settings.admin_name)
    yield


app = FastAPI(
    title="HR Assist",
    description="Backend API for employee HR services and profiles",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)


app.include_router(
    health_router,
    prefix="/api/v1",
)

app.include_router(auth_router, prefix="/api/v1")
app.include_router(customer_router, prefix="/api/v1")
app.include_router(admin_router, prefix="/api/v1")
app.include_router(cases_router, prefix="/api/v1")
app.include_router(
    agent_router,
    prefix="/api/v1",
)
app.include_router(employee_router, prefix="/api/v1")