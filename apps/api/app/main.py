import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import admin, coach, daily_word, db, jam, legal, payments, placement, quiz, roleplay, settings, support, tongue_twister, users, word_chain
from app.errors import NoSpeechDetected, ProviderFailed, ProviderUnavailable


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init()
    yield


app = FastAPI(title="English Learning API", lifespan=lifespan)

# Paths that keep working during maintenance: admin (to turn it off), health checks, the config the apps poll,
# support, and the legal pages.
OPEN_IN_MAINTENANCE = ("/v1/admin", "/v1/health", "/v1/app-config", "/v1/payments/webhook", "/v1/support", "/v1/legal")


@app.middleware("http")  # registered before CORS, so CORS wraps it and the 503 still reaches the browser
async def maintenance(request: Request, call_next):
    if (request.method != "OPTIONS" and request.url.path.startswith("/v1/") and not request.url.path.startswith(OPEN_IN_MAINTENANCE)
            and settings.get("maintenance_mode") == "on"):
        return JSONResponse({"detail": settings.get("maintenance_message"), "maintenance": True}, status_code=503)
    return await call_next(request)


app.add_middleware(
    CORSMiddleware,
    # comma-separated deployed web origins; spaces and trailing slashes would never match the browser's Origin header
    allow_origins=[o.strip().rstrip("/") for o in os.environ.get("WEB_ORIGIN", "http://localhost:3000").split(",") if o.strip()],
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",  # any local dev server (web :3000, Expo web :8081)
    allow_methods=["*"],
    allow_headers=["*"],
)
for module in (users, placement, roleplay, coach, jam, daily_word, word_chain, tongue_twister, quiz, payments, admin, support, legal):
    app.include_router(module.router)
app.include_router(support.admin_router)


@app.exception_handler(ProviderUnavailable)
async def unavailable(_: Request, e: ProviderUnavailable):
    return JSONResponse({"detail": str(e)}, status_code=503)


@app.exception_handler(ProviderFailed)
async def failed(_: Request, e: ProviderFailed):
    return JSONResponse({"detail": "A service we depend on failed. Please try again."}, status_code=502)


@app.exception_handler(NoSpeechDetected)
async def no_speech(_: Request, e: NoSpeechDetected):
    return JSONResponse({"detail": "No speech detected. Please try again and speak clearly."}, status_code=422)


@app.get("/v1/app-config")
def app_config():
    """Public: what both apps show before sign-in (maintenance screen, announcement banner)."""
    return {"maintenance": settings.get("maintenance_mode") == "on", "maintenance_message": settings.get("maintenance_message"),
            "announcement": settings.get("announcement"), "min_version": settings.get("min_app_version"),
            "latest_version": settings.get("latest_app_version"), "update_url": settings.get("app_update_url"),
            "api_url": settings.get("api_url").rstrip("/")}


@app.get("/v1/health")
def health():
    return {"status": "ok"}
