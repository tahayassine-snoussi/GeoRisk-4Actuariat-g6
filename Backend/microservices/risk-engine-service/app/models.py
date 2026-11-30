import enum
import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, Enum, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    """Date UTC naïve : toutes les dates du service sont stockées en UTC sans fuseau."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Level(str, enum.Enum):
    GREEN = "GREEN"
    YELLOW = "YELLOW"
    ORANGE = "ORANGE"
    RED = "RED"


class AlertLevel(str, enum.Enum):
    ORANGE = "ORANGE"
    RED = "RED"


class ReadingType(str, enum.Enum):
    FORECAST = "FORECAST"
    OBSERVED = "OBSERVED"


class ReadingSource(str, enum.Enum):
    REAL = "REAL"
    SIMULATED = "SIMULATED"


class Outcome(str, enum.Enum):
    PENDING = "PENDING"
    CONFIRMED = "CONFIRMED"
    FALSE_ALARM = "FALSE_ALARM"


def _enum(cls):
    # native_enum=False : colonne VARCHAR, pas de type ENUM PostgreSQL à migrer
    return Enum(cls, native_enum=False, length=20, validate_strings=True)


class Zone(Base):
    __tablename__ = "zones"

    id: Mapped[str] = mapped_column(String(10), primary_key=True)  # Z01..Z10
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    center_lat: Mapped[float] = mapped_column(Float, nullable=False)
    center_lon: Mapped[float] = mapped_column(Float, nullable=False)
    altitude_m: Mapped[float] = mapped_column(Float, nullable=False)
    river_distance_km: Mapped[float] = mapped_column(Float, nullable=False)
    past_flood_count: Mapped[int] = mapped_column(Integer, default=0)
    zone_score: Mapped[int] = mapped_column(Integer, default=0)  # 0..100
    last_level: Mapped[Level] = mapped_column(_enum(Level), default=Level.GREEN)
    last_probability: Mapped[float] = mapped_column(Float, default=0.0)
    claims_paid_total: Mapped[float] = mapped_column(Float, default=0.0)

    readings = relationship("WeatherReading", back_populates="zone", cascade="all, delete-orphan")
    alerts = relationship("HazardAlert", back_populates="zone", cascade="all, delete-orphan")


class WeatherReading(Base):
    __tablename__ = "weather_readings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    zone_id: Mapped[str] = mapped_column(ForeignKey("zones.id"), index=True)
    type: Mapped[ReadingType] = mapped_column(_enum(ReadingType))
    source: Mapped[ReadingSource] = mapped_column(_enum(ReadingSource))
    at: Mapped[datetime] = mapped_column(DateTime, index=True)
    rain_mm: Mapped[float] = mapped_column(Float)

    zone = relationship("Zone", back_populates="readings")


class HazardAlert(Base):
    __tablename__ = "hazard_alerts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    zone_id: Mapped[str] = mapped_column(ForeignKey("zones.id"), index=True)
    level: Mapped[AlertLevel] = mapped_column(_enum(AlertLevel))
    probability: Mapped[float] = mapped_column(Float)
    valid_from: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    valid_to: Mapped[datetime] = mapped_column(DateTime)
    outcome: Mapped[Outcome] = mapped_column(_enum(Outcome), default=Outcome.PENDING)

    zone = relationship("Zone", back_populates="alerts")


class ProcessedEvent(Base):
    """Idempotence : un événement (clé = event_id) n'est traité qu'une fois."""

    __tablename__ = "processed_events"

    event_id: Mapped[str] = mapped_column(String(100), primary_key=True)
    processed_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
