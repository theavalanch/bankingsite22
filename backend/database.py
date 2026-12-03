import os
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "banking.db")


def normalize_database_url(raw: str) -> str:
    val = (raw or "").strip()
    if not val:
        return ""
    # Handle accidental paste of Neon CLI snippet: psql 'postgresql://...'
    if val.lower().startswith("psql "):
        val = val[5:].strip()
    val = val.strip("'\"")
    if val.startswith("postgres://"):
        val = val.replace("postgres://", "postgresql://", 1)

    parsed = urlparse(val)
    if parsed.query:
        # Remove channel_binding which can fail on older libpq builds
        filtered_qs = [
            (k, v) for k, v in parse_qsl(parsed.query, keep_blank_values=True)
            if k.lower() != "channel_binding"
        ]
        parsed = parsed._replace(query=urlencode(filtered_qs))
        val = urlunparse(parsed)
    return val


DATABASE_URL = normalize_database_url(os.getenv("DATABASE_URL", ""))
if DATABASE_URL:
    engine = create_engine(DATABASE_URL, pool_pre_ping=True)
else:
    DATABASE_URL = f"sqlite:///{DB_PATH}"
    engine = create_engine(
        DATABASE_URL, connect_args={"check_same_thread": False}
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
