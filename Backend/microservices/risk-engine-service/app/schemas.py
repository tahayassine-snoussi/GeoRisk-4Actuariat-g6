from datetime import datetime

from pydantic import AliasChoices, BaseModel, ConfigDict, Field

from app.models import AlertLevel, Level, Outcome, ReadingSource, ReadingType


# ----------------------------- Zones -----------------------------

class ZoneBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    center_lat: float = Field(ge=-90, le=90)
    center_lon: float = Field(ge=-180, le=180)
    altitude_m: float
    river_distance_km: float = Field(ge=0)
    past_flood_count: int = Field(default=0, ge=0)


class ZoneCreate(ZoneBase):
    # Optionnel : généré automatiquement (Z11, Z12...) si absent
    id: str | None = Field(default=None, pattern=r"^Z\d{2,3}$", examples=["Z11"])


class ZoneUpdate(ZoneBase):
    pass


class ZoneOut(ZoneBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    zone_score: int
    last_level: Level
    last_probability: float
    claims_paid_total: float


class ZoneScoreOut(BaseModel):
    """Contrat pour le pricing-service (ZoneRiskCache : zoneId + score entier)."""

    zone_id: str
    score: int


# ----------------------------- Météo -----------------------------

class WeatherReadingCreate(BaseModel):
    zone_id: str
    type: ReadingType = ReadingType.FORECAST
    source: ReadingSource = ReadingSource.SIMULATED
    # Par défaut : maintenant + 1 h pour une prévision, maintenant pour une observation
    at: datetime | None = None
    rain_mm: float = Field(ge=0)


class WeatherReadingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    zone_id: str
    type: ReadingType
    source: ReadingSource
    at: datetime
    rain_mm: float


# ----------------------------- Alertes -----------------------------

class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    zone_id: str
    level: AlertLevel
    probability: float
    valid_from: datetime
    valid_to: datetime
    outcome: Outcome


class AlertOutcomeUpdate(BaseModel):
    outcome: Outcome


class AlertStatsOut(BaseModel):
    total: int
    pending: int
    confirmed: int
    false_alarm: int
    precision: float | None  # confirmed / (confirmed + false_alarm)


# ----------------------------- Risque -----------------------------

class WeatherSimulationIn(BaseModel):
    """POST /api/weather-simulations (dossier) : épisode de pluie simulé pour la démonstration."""

    zone_id: str = Field(min_length=1, validation_alias=AliasChoices("zoneId", "zone_id"), examples=["Z01"])
    rain_mm: float = Field(ge=0, le=1000, validation_alias=AliasChoices("rainMm", "rain_mm"),
                           description="Pluie prévue (mm)", examples=[120])
    hours_ahead: int = Field(default=1, ge=1, le=24, validation_alias=AliasChoices("hoursAhead", "hours_ahead"),
                             description="Dans combien d'heures (1 à 24)")


class EvaluationOut(BaseModel):
    zone_id: str
    zone_score: int
    rain_mm_horizon: float
    readings_used: int
    probability: float
    previous_level: Level
    level: Level
    alert_created: bool
    alert: AlertOut | None = None


# ----------------------------- Événements -----------------------------

class ClaimSettledEvent(BaseModel):
    """claim.settled (MS4 -> MS5). Accepte le format RabbitMQ de MS4 (camelCase : eventId, zoneId,
    alertId, paidAmount) et l'ancien format de POST /events/claim-settled (event_id, zone_id, amount)."""

    event_id: str = Field(min_length=1, max_length=100, validation_alias=AliasChoices("eventId", "event_id"))
    zone_id: str = Field(min_length=1, validation_alias=AliasChoices("zoneId", "zone_id"))
    amount: float = Field(ge=0, description="Montant indemnisé (TND)",
                          validation_alias=AliasChoices("paidAmount", "amount"))
    claim_id: int | None = Field(default=None, validation_alias=AliasChoices("claimId", "claim_id"))
    # alertId : null pour une déclaration du propriétaire (OWNER_DECLARATION)
    alert_id: str | None = Field(default=None, validation_alias=AliasChoices("alertId", "alert_id"))


class PreclaimDismissedEvent(BaseModel):
    """claim.preclaim.dismissed (MS4 -> MS5) : le propriétaire écarte le pré-sinistre ouvert par une alerte.
    Format de MS4 : { eventId, claimId, zoneId, alertId }."""

    event_id: str = Field(min_length=1, max_length=100, validation_alias=AliasChoices("eventId", "event_id"))
    zone_id: str = Field(min_length=1, validation_alias=AliasChoices("zoneId", "zone_id"))
    claim_id: int | None = Field(default=None, validation_alias=AliasChoices("claimId", "claim_id"))
    alert_id: str | None = Field(default=None, validation_alias=AliasChoices("alertId", "alert_id"))


class EventResult(BaseModel):
    event_id: str
    status: str  # PROCESSED | ALREADY_PROCESSED
    zone_id: str | None = None
    zone_score: int | None = None
    alerts_confirmed: int = 0
    alert_outcome: Outcome | None = None  # preclaim.dismissed : résultat de l'alerte concernée
