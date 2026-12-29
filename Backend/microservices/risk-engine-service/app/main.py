import logging
import sys
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request

from app import consumer, eureka, metrics, scheduler
from app.config import settings
from app.database import Base, SessionLocal, engine
from app.routers import actuator, alerts, events, health, risk, weather, zones
from app.services.zones import seed_zones

# Affiche les logs de MS5 (messages RabbitMQ publiés et reçus) ; les bibliothèques restent en WARNING
logging.basicConfig(level=logging.WARNING, stream=sys.stdout, format="%(asctime)s %(levelname)s [%(name)s] %(message)s")
logging.getLogger("app").setLevel(logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.db_reset_on_start:  # DEV uniquement
        Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)  # dev only; switch to Alembic later
    with SessionLocal() as db:
        created = seed_zones(db)
        if created:
            logger.info("%d zones de démonstration créées", created)
    await eureka.register()
    evaluation_task = scheduler.start(SessionLocal)
    event_consumer = consumer.start(SessionLocal)     # claim.settled (MS4)
    yield
    consumer.stop(event_consumer)
    await scheduler.stop(evaluation_task)
    await eureka.deregister()


app = FastAPI(title=settings.app_name, version=settings.app_version,
              description=settings.app_description, lifespan=lifespan)


@app.middleware("http")
async def count_requests(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    route = request.scope.get("route")  # modèle de l'adresse (/zones/{id}), pas l'adresse exacte
    metrics.record_request(response.status_code, request.method, getattr(route, "path", "UNKNOWN"),
                           time.perf_counter() - start)
    return response


app.include_router(health.router)
app.include_router(actuator.router)
app.include_router(zones.router)
app.include_router(weather.router)
app.include_router(risk.router)
app.include_router(risk.api_router)        # POST /api/weather-simulations
app.include_router(alerts.router)
app.include_router(events.router)


# Swagger UI du gateway n'accepte que OpenAPI 3.0.x -> on force 3.0.3
_default_openapi = app.openapi


def custom_openapi():
    schema = _default_openapi()
    schema["openapi"] = "3.0.3"
    return schema


app.openapi = custom_openapi