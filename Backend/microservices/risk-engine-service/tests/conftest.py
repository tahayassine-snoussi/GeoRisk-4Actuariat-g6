import os

os.environ["CONFIG_SERVER_URL"] = ""  # avant "import app" : les tests n'appellent pas le Config Server

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.services.zones import seed_zones


@pytest.fixture(autouse=True)
def no_real_weather(monkeypatch):
    """Le .env local peut contenir WEATHER_API_URL : les tests n'appellent jamais la vraie météo."""
    from app.config import settings
    monkeypatch.setattr(settings, "weather_api_url", "")


@pytest.fixture(autouse=True)
def published(monkeypatch):
    """Aucun RabbitMQ pendant les tests : les messages publiés sont gardés dans cette liste."""
    from app import messaging
    sent = []
    monkeypatch.setattr(messaging, "_publish",
                        lambda routing_key, payload: sent.append((routing_key, payload)) or True)
    return sent


@pytest.fixture()
def db_session():
    """Base SQLite en mémoire, recréée pour chaque test (pas besoin de PostgreSQL)."""
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False},
                           poolclass=StaticPool)
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    with Session() as session:
        seed_zones(session)
        yield session
    engine.dispose()


@pytest.fixture()
def client(db_session):
    app.dependency_overrides[get_db] = lambda: db_session
    # pas de "with" : le lifespan (PostgreSQL + Eureka) n'est pas démarré
    yield TestClient(app)
    app.dependency_overrides.clear()
