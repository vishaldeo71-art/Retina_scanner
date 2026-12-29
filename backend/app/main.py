from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes import router
from app.core.config import settings
from app.services.inference import registry


@asynccontextmanager
async def lifespan(_app: FastAPI):
    from app.services import retfound
    registry.load_startup_model()
    retfound.status()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Research-stage AI retinal image screening API.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(router)
