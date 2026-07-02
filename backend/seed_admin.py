"""Idempotent seed: creates admin + demo employee accounts."""
import asyncio
import os
import uuid
import bcrypt
from datetime import datetime, timezone
from pathlib import Path
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient

load_dotenv(Path(__file__).parent / '.env')

ACCOUNTS = [
    {"name": "Admin", "email": "admin@bygg.se", "password": "admin123", "role": "admin"},
    {"name": "Erik Andersson", "email": "erik@bygg.se", "password": "erik123", "role": "employee"},
]


async def seed():
    client = AsyncIOMotorClient(os.environ['MONGO_URL'])
    db = client[os.environ['DB_NAME']]
    for acc in ACCOUNTS:
        existing = await db.users.find_one({"email": acc["email"]})
        pw_hash = bcrypt.hashpw(acc["password"].encode(), bcrypt.gensalt()).decode()
        if existing:
            await db.users.update_one({"email": acc["email"]}, {"$set": {"password_hash": pw_hash, "role": acc["role"]}})
            print(f"Updated {acc['email']}")
        else:
            await db.users.insert_one({
                "id": str(uuid.uuid4()),
                "name": acc["name"],
                "email": acc["email"],
                "role": acc["role"],
                "password_hash": pw_hash,
                "created_at": datetime.now(timezone.utc).isoformat(),
            })
            print(f"Created {acc['email']}")
    client.close()


if __name__ == "__main__":
    asyncio.run(seed())
