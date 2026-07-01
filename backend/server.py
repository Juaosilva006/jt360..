from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import uuid
import logging
import secrets
from datetime import datetime, timezone, timedelta
from typing import List, Optional

import bcrypt
import jwt
import requests
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, status, UploadFile, File, Form
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import FileResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr, ConfigDict

# -------------------- Setup --------------------
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALGORITHM = "HS256"
ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "admin@jt360.com")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "jt360admin")

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

# Emergent Object Storage
STORAGE_URL = "https://integrations.emergentagent.com/objstore/api/v1/storage"
EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY", "")
APP_NAME = "jt360"
storage_key: Optional[str] = None


def init_storage() -> Optional[str]:
    global storage_key
    if storage_key:
        return storage_key
    if not EMERGENT_KEY:
        return None
    try:
        resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_KEY}, timeout=30)
        resp.raise_for_status()
        storage_key = resp.json()["storage_key"]
        return storage_key
    except Exception as e:
        logging.getLogger("jt360").error(f"Storage init failed: {e}")
        return None


def storage_put(path: str, data: bytes, content_type: str) -> dict:
    key = init_storage()
    if not key:
        raise HTTPException(status_code=503, detail="Storage indisponível")
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data,
        timeout=180,
    )
    if resp.status_code == 403:
        # Refresh key once
        global storage_key
        storage_key = None
        key = init_storage()
        resp = requests.put(
            f"{STORAGE_URL}/objects/{path}",
            headers={"X-Storage-Key": key, "Content-Type": content_type},
            data=data,
            timeout=180,
        )
    resp.raise_for_status()
    return resp.json()


def storage_get(path: str) -> tuple:
    key = init_storage()
    if not key:
        raise HTTPException(status_code=503, detail="Storage indisponível")
    resp = requests.get(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key},
        timeout=120,
    )
    if resp.status_code == 403:
        global storage_key
        storage_key = None
        key = init_storage()
        resp = requests.get(
            f"{STORAGE_URL}/objects/{path}",
            headers={"X-Storage-Key": key},
            timeout=120,
        )
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")


app = FastAPI(title="JT 360 API")
api_router = APIRouter(prefix="/api")
bearer_scheme = HTTPBearer(auto_error=False)

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger("jt360")


# -------------------- Helpers --------------------
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user_id: str, email: str, is_admin: bool) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "admin": is_admin,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "iat": datetime.now(timezone.utc),
        "type": "access",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# -------------------- Models --------------------
class UserPublic(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    email: EmailStr
    name: str
    admin: bool
    created_at: str


class LoginInput(BaseModel):
    email: EmailStr
    password: str


class RegisterInput(BaseModel):
    email: EmailStr
    password: str
    name: str
    admin: bool = False


class EventCreate(BaseModel):
    name: str
    date: str  # ISO date string
    location: str
    description: Optional[str] = ""
    cover_url: Optional[str] = ""
    status: Optional[str] = "upcoming"  # upcoming | live | completed


class EventUpdate(BaseModel):
    name: Optional[str] = None
    date: Optional[str] = None
    location: Optional[str] = None
    description: Optional[str] = None
    cover_url: Optional[str] = None
    status: Optional[str] = None
    rec_audio_default: Optional[bool] = None
    rec_music_volume: Optional[float] = None
    rec_duration: Optional[int] = None
    rec_is_360: Optional[bool] = None


class Event(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    date: str
    location: str
    description: str = ""
    cover_url: str = ""
    status: str = "upcoming"
    owner_id: str
    share_token: str
    rec_audio_default: Optional[bool] = None
    rec_music_volume: Optional[float] = None
    rec_duration: Optional[int] = None
    rec_is_360: Optional[bool] = None
    created_at: str
    updated_at: str


# -------------------- Auth dep --------------------
async def get_current_user(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> dict:
    if creds is None or not creds.credentials:
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = creds.credentials
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = await db.users.find_one({"id": payload.get("sub")}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


async def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if not user.get("admin"):
        raise HTTPException(status_code=403, detail="Admin only")
    return user


# -------------------- Auth Endpoints --------------------
@api_router.post("/auth/login")
async def login(payload: LoginInput):
    email = payload.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Email ou senha inválidos")
    token = create_access_token(user["id"], user["email"], user.get("admin", False))
    return {
        "token": token,
        "user": {
            "id": user["id"],
            "email": user["email"],
            "name": user["name"],
            "admin": user.get("admin", False),
            "created_at": user["created_at"],
        },
    }


@api_router.get("/auth/me", response_model=UserPublic)
async def me(user: dict = Depends(get_current_user)):
    return UserPublic(
        id=user["id"],
        email=user["email"],
        name=user["name"],
        admin=user.get("admin", False),
        created_at=user["created_at"],
    )


@api_router.post("/auth/register", response_model=UserPublic)
async def register(payload: RegisterInput, _admin: dict = Depends(require_admin)):
    email = payload.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email já cadastrado")
    user_doc = {
        "id": str(uuid.uuid4()),
        "email": email,
        "name": payload.name.strip(),
        "password_hash": hash_password(payload.password),
        "admin": bool(payload.admin),
        "created_at": now_iso(),
    }
    await db.users.insert_one(user_doc)
    return UserPublic(
        id=user_doc["id"],
        email=user_doc["email"],
        name=user_doc["name"],
        admin=user_doc["admin"],
        created_at=user_doc["created_at"],
    )


@api_router.get("/users", response_model=List[UserPublic])
async def list_users(_admin: dict = Depends(require_admin)):
    docs = await db.users.find({}, {"_id": 0, "password_hash": 0}).to_list(500)
    return [UserPublic(**d) for d in docs]


# -------------------- Events Endpoints --------------------
@api_router.get("/events", response_model=List[Event])
async def list_events(user: dict = Depends(get_current_user)):
    query = {} if user.get("admin") else {"owner_id": user["id"]}
    docs = await db.events.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [Event(**d) for d in docs]


@api_router.post("/events", response_model=Event)
async def create_event(payload: EventCreate, user: dict = Depends(get_current_user)):
    event = {
        "id": str(uuid.uuid4()),
        "name": payload.name.strip(),
        "date": payload.date,
        "location": payload.location.strip(),
        "description": (payload.description or "").strip(),
        "cover_url": (payload.cover_url or "").strip(),
        "status": payload.status or "upcoming",
        "owner_id": user["id"],
        "share_token": secrets.token_urlsafe(12),
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    await db.events.insert_one(event)
    return Event(**event)


@api_router.get("/events/{event_id}", response_model=Event)
async def get_event(event_id: str, user: dict = Depends(get_current_user)):
    doc = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Evento não encontrado")
    if not user.get("admin") and doc["owner_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Sem permissão")
    return Event(**doc)


@api_router.put("/events/{event_id}", response_model=Event)
async def update_event(event_id: str, payload: EventUpdate, user: dict = Depends(get_current_user)):
    doc = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Evento não encontrado")
    if not user.get("admin") and doc["owner_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Sem permissão")
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if updates:
        updates["updated_at"] = now_iso()
        await db.events.update_one({"id": event_id}, {"$set": updates})
    new_doc = await db.events.find_one({"id": event_id}, {"_id": 0})
    return Event(**new_doc)


@api_router.delete("/events/{event_id}")
async def delete_event(event_id: str, user: dict = Depends(get_current_user)):
    doc = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Evento não encontrado")
    if not user.get("admin") and doc["owner_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Sem permissão")
    await db.events.delete_one({"id": event_id})
    return {"deleted": True, "id": event_id}


@api_router.get("/events/stats/summary")
async def events_stats(user: dict = Depends(get_current_user)):
    query = {} if user.get("admin") else {"owner_id": user["id"]}
    total = await db.events.count_documents(query)
    upcoming = await db.events.count_documents({**query, "status": "upcoming"})
    live = await db.events.count_documents({**query, "status": "live"})
    completed = await db.events.count_documents({**query, "status": "completed"})
    return {"total": total, "upcoming": upcoming, "live": live, "completed": completed}


# -------------------- Public Share --------------------
@api_router.get("/share/{token}")
async def get_shared_event(token: str):
    doc = await db.events.find_one({"share_token": token}, {"_id": 0, "owner_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Link inválido ou expirado")
    recordings = await db.recordings.find(
        {"event_id": doc["id"], "is_deleted": {"$ne": True}},
        {"_id": 0, "owner_id": 0, "storage_path": 0, "is_deleted": 0},
    ).sort("created_at", -1).to_list(200)
    doc["recordings"] = recordings
    return doc


# -------------------- Recordings --------------------
ALLOWED_VIDEO_TYPES = {"video/webm", "video/mp4", "video/quicktime", "video/x-matroska"}
MAX_UPLOAD_BYTES = 200 * 1024 * 1024  # 200 MB per recording (mocked storage)


@api_router.post("/events/{event_id}/recordings")
async def upload_recording(
    event_id: str,
    file: UploadFile = File(...),
    duration_ms: int = Form(0),
    title: str = Form(""),
    is_360: str = Form("false"),
    user: dict = Depends(get_current_user),
):
    ev = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not ev:
        raise HTTPException(status_code=404, detail="Evento não encontrado")
    if not user.get("admin") and ev["owner_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Sem permissão")

    content_type = (file.content_type or "").lower()
    if not content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="Apenas arquivos de vídeo são permitidos")

    data = await file.read()
    size = len(data)
    if size > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Arquivo muito grande (limite 200MB)")
    if size == 0:
        raise HTTPException(status_code=400, detail="Arquivo vazio")

    rec_id = str(uuid.uuid4())
    ext = "webm"
    if "mp4" in content_type:
        ext = "mp4"
    elif "quicktime" in content_type:
        ext = "mov"

    path = f"{APP_NAME}/events/{event_id}/{rec_id}.{ext}"
    result = storage_put(path, data, content_type)

    rec_doc = {
        "id": rec_id,
        "event_id": event_id,
        "owner_id": user["id"],
        "storage_path": result["path"],
        "url": f"/api/media/{rec_id}",
        "size_bytes": size,
        "content_type": content_type,
        "duration_ms": duration_ms,
        "title": (title or f"Gravação {datetime.now(timezone.utc).strftime('%d/%m %H:%M')}").strip(),
        "is_360": str(is_360).lower() in ("true", "1", "yes"),
        "is_deleted": False,
        "created_at": now_iso(),
    }
    await db.recordings.insert_one(rec_doc)
    return {k: v for k, v in rec_doc.items() if k not in ("_id", "owner_id", "storage_path", "is_deleted")}


@api_router.get("/events/{event_id}/recordings")
async def list_recordings(event_id: str, user: dict = Depends(get_current_user)):
    ev = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not ev:
        raise HTTPException(status_code=404, detail="Evento não encontrado")
    if not user.get("admin") and ev["owner_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Sem permissão")
    docs = await db.recordings.find(
        {"event_id": event_id, "is_deleted": {"$ne": True}},
        {"_id": 0, "owner_id": 0, "storage_path": 0, "is_deleted": 0},
    ).sort("created_at", -1).to_list(500)
    return docs


@api_router.delete("/events/{event_id}/recordings/{rec_id}")
async def delete_recording(event_id: str, rec_id: str, user: dict = Depends(get_current_user)):
    rec = await db.recordings.find_one({"id": rec_id, "event_id": event_id}, {"_id": 0})
    if not rec:
        raise HTTPException(status_code=404, detail="Gravação não encontrada")
    if not user.get("admin") and rec["owner_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Sem permissão")
    # Soft-delete (object storage has no delete API)
    await db.recordings.update_one({"id": rec_id}, {"$set": {"is_deleted": True}})
    return {"deleted": True, "id": rec_id}


@api_router.get("/media/{rec_id}")
async def serve_media(rec_id: str):
    # Public read by recording id — needed so <video src> and share page can play without auth
    rec = await db.recordings.find_one(
        {"id": rec_id, "is_deleted": {"$ne": True}}, {"_id": 0}
    )
    if not rec:
        raise HTTPException(status_code=404, detail="Mídia não encontrada")
    data, ct = storage_get(rec["storage_path"])
    return Response(content=data, media_type=rec.get("content_type") or ct)


# -------------------- Health --------------------
@api_router.get("/")
async def root():
    return {"app": "JT 360", "status": "ok"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


# -------------------- Startup --------------------
@app.on_event("startup")
async def startup_event():
    await db.users.create_index("email", unique=True)
    await db.events.create_index("share_token", unique=True)
    await db.events.create_index("owner_id")
    await db.recordings.create_index("event_id")
    await db.recordings.create_index("owner_id")

    init_storage()

    existing = await db.users.find_one({"email": ADMIN_EMAIL})
    if existing is None:
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "email": ADMIN_EMAIL,
            "name": "Admin JT 360",
            "password_hash": hash_password(ADMIN_PASSWORD),
            "admin": True,
            "created_at": now_iso(),
        })
        logger.info(f"Seeded admin: {ADMIN_EMAIL}")
    elif not verify_password(ADMIN_PASSWORD, existing["password_hash"]):
        await db.users.update_one(
            {"email": ADMIN_EMAIL},
            {"$set": {"password_hash": hash_password(ADMIN_PASSWORD), "admin": True}},
        )
        logger.info(f"Updated admin password for {ADMIN_EMAIL}")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
