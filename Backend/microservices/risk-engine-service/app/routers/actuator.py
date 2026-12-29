"""Endpoints de supervision au format Spring Boot Actuator (comme les autres microservices)."""
import shutil

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import JSONResponse, PlainTextResponse
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app import metrics
from app.config import settings
from app.database import get_db
from app.models import HazardAlert, Outcome, Zone

router = APIRouter(prefix="/actuator", tags=["actuator"])

METRIC_NAMES = ["http.server.requests", "process.uptime", "risk.zones.count", "risk.alerts.pending"]


@router.get("")
def index():
    return {"_links": {name: {"href": f"/actuator/{name}"} for name in ("health", "info", "metrics")}}


@router.get("/health")
def health(db: Session = Depends(get_db)):
    components: dict = {}
    try:
        db.execute(text("SELECT 1"))
        components["db"] = {"status": "UP", "details": {
            "database": db.get_bind().dialect.name, "validationQuery": "SELECT 1"}}
    except Exception as exc:
        components["db"] = {"status": "DOWN", "details": {"error": type(exc).__name__}}

    disk = shutil.disk_usage(".")
    components["diskSpace"] = {"status": "UP", "details": {
        "total": disk.total, "free": disk.free, "threshold": 10 * 1024 * 1024}}
    components["ping"] = {"status": "UP"}

    status = "UP" if all(c["status"] == "UP" for c in components.values()) else "DOWN"
    return JSONResponse({"status": status, "components": components},
                        status_code=200 if status == "UP" else 503)


@router.get("/info")
def info():
    return {"app": {"name": settings.app_name, "version": settings.app_version,
                    "description": settings.app_description}}


@router.get("/metrics")
def metrics_index():
    return {"names": METRIC_NAMES}


@router.get("/metrics/{name}")
def metric(name: str, db: Session = Depends(get_db)):
    if name == "http.server.requests":
        return {"name": name, "measurements": [{"statistic": "COUNT", "value": metrics.requests_total()}],
                "availableTags": [{"tag": "status", "values": list(metrics.requests_by_status())}],
                "byStatus": metrics.requests_by_status()}
    if name == "process.uptime":
        return {"name": name, "baseUnit": "seconds",
                "measurements": [{"statistic": "VALUE", "value": metrics.uptime_seconds()}]}
    if name == "risk.zones.count":
        value = db.scalar(select(func.count(Zone.id))) or 0
        return {"name": name, "measurements": [{"statistic": "VALUE", "value": value}]}
    if name == "risk.alerts.pending":
        value = db.scalar(select(func.count(HazardAlert.id)).where(HazardAlert.outcome == Outcome.PENDING)) or 0
        return {"name": name, "measurements": [{"statistic": "VALUE", "value": value}]}
    raise HTTPException(404, f"Métrique {name} inconnue")


@router.get("/prometheus", response_class=PlainTextResponse)
def prometheus(db: Session = Depends(get_db)):
    """Métriques au format texte de Prometheus, avec les mêmes noms que les services Spring."""
    lines = ["# TYPE http_server_requests_seconds summary"]
    for method, uri, status, count, seconds in metrics.requests_by_route():
        labels = f'{{method="{method}",status="{status}",uri="{uri}"}}'
        lines.append(f"http_server_requests_seconds_count{labels} {count}")
        lines.append(f"http_server_requests_seconds_sum{labels} {seconds:.6f}")
    zones = db.scalar(select(func.count(Zone.id))) or 0
    pending = db.scalar(select(func.count(HazardAlert.id)).where(HazardAlert.outcome == Outcome.PENDING)) or 0
    for name, value in (("process_uptime_seconds", metrics.uptime_seconds()),
                        ("risk_zones_count", zones), ("risk_alerts_pending", pending)):
        lines += [f"# TYPE {name} gauge", f"{name} {value}"]
    return PlainTextResponse("\n".join(lines) + "\n", media_type="text/plain; version=0.0.4; charset=utf-8")
