from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import bcrypt
import jwt
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timedelta, timezone

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ.get('JWT_SECRET', 'byggapp-dev-secret')
JWT_ALGORITHM = 'HS256'
TOKEN_EXPIRE_DAYS = 30

app = FastAPI(title="Byggkollen API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


# ---------- Helpers ----------
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())


def create_token(user: dict) -> str:
    payload = {
        "sub": user["id"],
        "email": user["email"],
        "role": user["role"],
        "exp": datetime.now(timezone.utc) + timedelta(days=TOKEN_EXPIRE_DAYS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Ogiltig eller utgången token")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Användaren finns inte")
    return user


async def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Endast admin har behörighet")
    return user


# ---------- Models ----------
class RegisterInput(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(min_length=6)
    role: str = Field(default="employee", pattern="^(admin|employee)$")


class LoginInput(BaseModel):
    email: EmailStr
    password: str


class ProjectInput(BaseModel):
    name: str
    address: str = ""
    client_name: str = ""
    status: str = "planering"  # planering | pagaende | pausad | avslutad
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    description: str = ""


class PhotoInput(BaseModel):
    image_base64: str
    caption: str = ""


class TimeEntryInput(BaseModel):
    project_id: str
    date: str
    hours: float = Field(gt=0, le=24)
    note: str = ""


class MaterialInput(BaseModel):
    project_id: str
    name: str
    quantity: float = 1
    unit: str = "st"
    cost: float = 0
    supplier: str = ""
    date: Optional[str] = None


class InvoiceLine(BaseModel):
    description: str
    quantity: float = 1
    unit_price: float = 0


class InvoiceInput(BaseModel):
    type: str = Field(pattern="^(offert|faktura)$")
    customer_name: str
    project_id: Optional[str] = None
    lines: List[InvoiceLine] = []
    status: str = "utkast"  # utkast | skickad | accepterad | betald
    note: str = ""


class TripInput(BaseModel):
    date: str
    from_location: str
    to_location: str
    km: float = Field(gt=0)
    project_id: Optional[str] = None
    purpose: str = ""


class StatusUpdate(BaseModel):
    status: str


# ---------- Auth ----------
@api_router.post("/auth/register")
async def register(data: RegisterInput):
    existing = await db.users.find_one({"email": data.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="E-postadressen är redan registrerad")
    user = {
        "id": str(uuid.uuid4()),
        "name": data.name,
        "email": data.email.lower(),
        "role": data.role,
        "password_hash": hash_password(data.password),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(user)
    user.pop("password_hash")
    user.pop("_id", None)
    return {"access_token": create_token(user), "user": user}


@api_router.post("/auth/login")
async def login(data: LoginInput):
    user = await db.users.find_one({"email": data.email.lower()})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Fel e-post eller lösenord")
    user.pop("password_hash")
    user.pop("_id", None)
    return {"access_token": create_token(user), "user": user}


@api_router.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user


@api_router.get("/users")
async def list_users(user: dict = Depends(get_current_user)):
    users = await db.users.find({}, {"_id": 0, "password_hash": 0}).to_list(500)
    return users


# ---------- Projects ----------
@api_router.get("/projects")
async def list_projects(user: dict = Depends(get_current_user)):
    projects = await db.projects.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    for p in projects:
        photo = await db.photos.find_one({"project_id": p["id"]}, {"_id": 0}, sort=[("created_at", -1)])
        p["cover_photo"] = photo["image_base64"] if photo else None
        p["photo_count"] = await db.photos.count_documents({"project_id": p["id"]})
    return projects


@api_router.post("/projects")
async def create_project(data: ProjectInput, user: dict = Depends(require_admin)):
    project = {
        "id": str(uuid.uuid4()),
        **data.model_dump(),
        "created_by": user["id"],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.projects.insert_one(project)
    project.pop("_id", None)
    return project


@api_router.get("/projects/{project_id}")
async def get_project(project_id: str, user: dict = Depends(get_current_user)):
    project = await db.projects.find_one({"id": project_id}, {"_id": 0})
    if not project:
        raise HTTPException(status_code=404, detail="Projektet finns inte")
    total_hours = 0
    async for e in db.time_entries.find({"project_id": project_id}):
        total_hours += e["hours"]
    material_cost = 0
    async for m in db.materials.find({"project_id": project_id}):
        material_cost += m["cost"]
    project["total_hours"] = total_hours
    project["material_cost"] = material_cost
    return project


@api_router.put("/projects/{project_id}")
async def update_project(project_id: str, data: ProjectInput, user: dict = Depends(require_admin)):
    result = await db.projects.update_one({"id": project_id}, {"$set": data.model_dump()})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Projektet finns inte")
    return await db.projects.find_one({"id": project_id}, {"_id": 0})


@api_router.delete("/projects/{project_id}")
async def delete_project(project_id: str, user: dict = Depends(require_admin)):
    await db.projects.delete_one({"id": project_id})
    await db.photos.delete_many({"project_id": project_id})
    await db.materials.delete_many({"project_id": project_id})
    return {"ok": True}


# ---------- Photos ----------
@api_router.get("/projects/{project_id}/photos")
async def list_photos(project_id: str, user: dict = Depends(get_current_user)):
    photos = await db.photos.find({"project_id": project_id}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return photos


@api_router.post("/projects/{project_id}/photos")
async def add_photo(project_id: str, data: PhotoInput, user: dict = Depends(get_current_user)):
    project = await db.projects.find_one({"id": project_id})
    if not project:
        raise HTTPException(status_code=404, detail="Projektet finns inte")
    photo = {
        "id": str(uuid.uuid4()),
        "project_id": project_id,
        "image_base64": data.image_base64,
        "caption": data.caption,
        "uploaded_by": user["id"],
        "uploaded_by_name": user["name"],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.photos.insert_one(photo)
    photo.pop("_id", None)
    return photo


@api_router.delete("/photos/{photo_id}")
async def delete_photo(photo_id: str, user: dict = Depends(get_current_user)):
    photo = await db.photos.find_one({"id": photo_id})
    if not photo:
        raise HTTPException(status_code=404, detail="Bilden finns inte")
    if user["role"] != "admin" and photo["uploaded_by"] != user["id"]:
        raise HTTPException(status_code=403, detail="Ingen behörighet")
    await db.photos.delete_one({"id": photo_id})
    return {"ok": True}


# ---------- Time entries ----------
@api_router.get("/time-entries")
async def list_time_entries(project_id: Optional[str] = None, mine: bool = False,
                            user: dict = Depends(get_current_user)):
    query = {}
    if project_id:
        query["project_id"] = project_id
    if mine or user["role"] != "admin":
        query["user_id"] = user["id"]
    entries = await db.time_entries.find(query, {"_id": 0}).sort("date", -1).to_list(1000)
    return entries


@api_router.post("/time-entries")
async def create_time_entry(data: TimeEntryInput, user: dict = Depends(get_current_user)):
    project = await db.projects.find_one({"id": data.project_id})
    if not project:
        raise HTTPException(status_code=404, detail="Projektet finns inte")
    entry = {
        "id": str(uuid.uuid4()),
        **data.model_dump(),
        "project_name": project["name"],
        "user_id": user["id"],
        "user_name": user["name"],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.time_entries.insert_one(entry)
    entry.pop("_id", None)
    return entry


@api_router.delete("/time-entries/{entry_id}")
async def delete_time_entry(entry_id: str, user: dict = Depends(get_current_user)):
    entry = await db.time_entries.find_one({"id": entry_id})
    if not entry:
        raise HTTPException(status_code=404, detail="Tidsposten finns inte")
    if user["role"] != "admin" and entry["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Ingen behörighet")
    await db.time_entries.delete_one({"id": entry_id})
    return {"ok": True}


# ---------- Materials ----------
@api_router.get("/materials")
async def list_materials(project_id: Optional[str] = None, user: dict = Depends(get_current_user)):
    query = {"project_id": project_id} if project_id else {}
    materials = await db.materials.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return materials


@api_router.post("/materials")
async def create_material(data: MaterialInput, user: dict = Depends(get_current_user)):
    project = await db.projects.find_one({"id": data.project_id})
    if not project:
        raise HTTPException(status_code=404, detail="Projektet finns inte")
    material = {
        "id": str(uuid.uuid4()),
        **data.model_dump(),
        "project_name": project["name"],
        "added_by": user["id"],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    if not material.get("date"):
        material["date"] = datetime.now(timezone.utc).date().isoformat()
    await db.materials.insert_one(material)
    material.pop("_id", None)
    return material


@api_router.delete("/materials/{material_id}")
async def delete_material(material_id: str, user: dict = Depends(get_current_user)):
    await db.materials.delete_one({"id": material_id})
    return {"ok": True}


# ---------- Invoices / Quotes ----------
@api_router.get("/invoices")
async def list_invoices(type: Optional[str] = None, user: dict = Depends(get_current_user)):
    query = {"type": type} if type else {}
    invoices = await db.invoices.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)
    return invoices


@api_router.post("/invoices")
async def create_invoice(data: InvoiceInput, user: dict = Depends(require_admin)):
    count = await db.invoices.count_documents({"type": data.type})
    prefix = "OFF" if data.type == "offert" else "FAK"
    project_name = None
    if data.project_id:
        project = await db.projects.find_one({"id": data.project_id})
        project_name = project["name"] if project else None
    total = sum(l.quantity * l.unit_price for l in data.lines)
    invoice = {
        "id": str(uuid.uuid4()),
        "number": f"{prefix}-{count + 1:04d}",
        **data.model_dump(),
        "project_name": project_name,
        "total": total,
        "created_by": user["id"],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.invoices.insert_one(invoice)
    invoice.pop("_id", None)
    return invoice


@api_router.patch("/invoices/{invoice_id}/status")
async def update_invoice_status(invoice_id: str, data: StatusUpdate, user: dict = Depends(require_admin)):
    result = await db.invoices.update_one({"id": invoice_id}, {"$set": {"status": data.status}})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Fakturan finns inte")
    return await db.invoices.find_one({"id": invoice_id}, {"_id": 0})


@api_router.delete("/invoices/{invoice_id}")
async def delete_invoice(invoice_id: str, user: dict = Depends(require_admin)):
    await db.invoices.delete_one({"id": invoice_id})
    return {"ok": True}


# ---------- Trips (Körjournal) ----------
@api_router.get("/trips")
async def list_trips(user: dict = Depends(get_current_user)):
    query = {} if user["role"] == "admin" else {"user_id": user["id"]}
    trips = await db.trips.find(query, {"_id": 0}).sort("date", -1).to_list(1000)
    return trips


@api_router.post("/trips")
async def create_trip(data: TripInput, user: dict = Depends(get_current_user)):
    project_name = None
    if data.project_id:
        project = await db.projects.find_one({"id": data.project_id})
        project_name = project["name"] if project else None
    trip = {
        "id": str(uuid.uuid4()),
        **data.model_dump(),
        "project_name": project_name,
        "user_id": user["id"],
        "user_name": user["name"],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.trips.insert_one(trip)
    trip.pop("_id", None)
    return trip


@api_router.delete("/trips/{trip_id}")
async def delete_trip(trip_id: str, user: dict = Depends(get_current_user)):
    trip = await db.trips.find_one({"id": trip_id})
    if not trip:
        raise HTTPException(status_code=404, detail="Resan finns inte")
    if user["role"] != "admin" and trip["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Ingen behörighet")
    await db.trips.delete_one({"id": trip_id})
    return {"ok": True}


# ---------- Dashboard ----------
@api_router.get("/dashboard")
async def dashboard(user: dict = Depends(get_current_user)):
    active_projects = await db.projects.count_documents({"status": "pagaende"})
    total_projects = await db.projects.count_documents({})

    # hours this week (current user, or all if admin)
    today = datetime.now(timezone.utc).date()
    week_start = (today - timedelta(days=today.weekday())).isoformat()
    query = {"date": {"$gte": week_start}}
    if user["role"] != "admin":
        query["user_id"] = user["id"]
    week_hours = 0
    async for e in db.time_entries.find(query):
        week_hours += e["hours"]

    unpaid = 0
    unpaid_count = 0
    async for inv in db.invoices.find({"type": "faktura", "status": {"$in": ["utkast", "skickad"]}}):
        unpaid += inv["total"]
        unpaid_count += 1

    material_cost = 0
    async for m in db.materials.find({}):
        material_cost += m["cost"]

    km_month = 0
    month_start = today.replace(day=1).isoformat()
    trip_query = {"date": {"$gte": month_start}}
    if user["role"] != "admin":
        trip_query["user_id"] = user["id"]
    async for t in db.trips.find(trip_query):
        km_month += t["km"]

    recent = await db.projects.find({"status": "pagaende"}, {"_id": 0}).sort("created_at", -1).to_list(3)
    for p in recent:
        photo = await db.photos.find_one({"project_id": p["id"]}, {"_id": 0}, sort=[("created_at", -1)])
        p["cover_photo"] = photo["image_base64"] if photo else None

    return {
        "active_projects": active_projects,
        "total_projects": total_projects,
        "week_hours": week_hours,
        "unpaid_total": unpaid,
        "unpaid_count": unpaid_count,
        "material_cost": material_cost,
        "km_month": km_month,
        "recent_projects": recent,
    }


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
