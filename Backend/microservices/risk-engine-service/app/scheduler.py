"""Évaluation périodique du risque (dossier : toutes les heures, toutes les minutes en démo).

Une tâche asyncio lancée au démarrage (lifespan) appelle, à chaque intervalle, la même évaluation
que POST /risk/evaluate. Le travail en base (synchrone) tourne dans un thread pour ne pas bloquer
les requêtes HTTP. Une erreur sur une zone n'arrête ni le cycle ni la boucle.

Réglages (.env) : RISK_SCHEDULER_ENABLED, RISK_EVALUATION_INTERVAL_SECONDS, RISK_EVALUATION_HORIZON_HOURS.
"""
import asyncio
import logging
from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.config import settings
from app.models import Zone, utcnow
from app.services import risk as risk_service
from app.services import weather as weather_service

logger = logging.getLogger(__name__)

# État du dernier cycle, affiché par GET /risk/scheduler
state: dict = {"enabled": False, "interval_seconds": None, "last_run_at": None,
               "next_run_at": None, "last_result": None}


def run_evaluation_cycle(session_factory: sessionmaker, horizon_hours: int,
                         now: datetime | None = None) -> dict:
    """Évalue toutes les zones. Retourne un résumé : zones évaluées, alertes créées, erreurs."""
    evaluated, alerts_created, errors, weather_fetched = 0, [], {}, []
    fetch_weather = settings.risk_fetch_weather and bool(settings.weather_api_url)
    with session_factory() as db:  # type: Session
        zone_ids = db.scalars(select(Zone.id).order_by(Zone.id)).all()
        for zone_id in zone_ids:
            try:
                zone = db.get(Zone, zone_id)
                if zone is None:          # supprimée entre-temps
                    continue
                if fetch_weather:         # vraie météo d'abord ; API en panne : on évalue avec l'existant
                    try:
                        source, _ = weather_service.refresh_forecast(db, zone, horizon_hours,
                                                                     allow_simulated=False)
                        if source is not None:
                            weather_fetched.append(zone_id)
                    except Exception as exc:
                        db.rollback()
                        logger.warning("Météo non récupérée pour %s : %s", zone_id, exc)
                result = risk_service.evaluate_zone(db, zone, horizon_hours, now=now)
                evaluated += 1
                if result.alert_created:
                    alerts_created.append(zone_id)
            except Exception as exc:      # une zone en erreur ne bloque pas les autres
                db.rollback()
                errors[zone_id] = str(exc)
                logger.exception("Évaluation planifiée : échec pour la zone %s", zone_id)
    return {"zones_evaluated": evaluated, "alerts_created": alerts_created, "errors": errors,
            "weather_fetched": weather_fetched}


async def _loop(session_factory: sessionmaker, interval: int, horizon_hours: int) -> None:
    while True:
        state["next_run_at"] = (utcnow() + timedelta(seconds=interval)).isoformat()
        await asyncio.sleep(interval)
        try:
            result = await asyncio.to_thread(run_evaluation_cycle, session_factory, horizon_hours)
            state["last_run_at"] = utcnow().isoformat()
            state["last_result"] = result
            logger.info("Évaluation planifiée : %d zone(s), alertes créées %s, erreurs %d",
                        result["zones_evaluated"], result["alerts_created"], len(result["errors"]))
        except Exception:                 # ex. PostgreSQL arrêté : on réessaie au prochain cycle
            logger.exception("Évaluation planifiée : cycle en échec")


def start(session_factory: sessionmaker) -> asyncio.Task | None:
    """Appelé au démarrage. Premier cycle après un intervalle (pas à chaque redémarrage --reload)."""
    if not settings.risk_scheduler_enabled:
        logger.info("Évaluation planifiée désactivée (RISK_SCHEDULER_ENABLED=false)")
        return None
    interval = settings.risk_evaluation_interval_seconds
    state.update(enabled=True, interval_seconds=interval)
    logger.info("Évaluation planifiée toutes les %d s", interval)
    return asyncio.create_task(
        _loop(session_factory, interval, settings.risk_evaluation_horizon_hours))


async def stop(task: asyncio.Task | None) -> None:
    if task is None:
        return
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass
