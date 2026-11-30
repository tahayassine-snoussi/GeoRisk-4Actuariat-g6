import logging

import py_eureka_client.eureka_client as eureka_client

from app.config import settings

logger = logging.getLogger(__name__)
_registered = False


async def register() -> None:
    """Enregistre le service dans Eureka. Le service démarre même si Eureka est absent."""
    global _registered
    host = settings.instance_ip or "localhost"
    base = f"http://{host}:{settings.port}"
    try:
        await eureka_client.init_async(
            eureka_server=settings.eureka_url,
            app_name=settings.app_name,
            instance_port=settings.port,
            instance_ip=settings.instance_ip or None,
            instance_host=settings.instance_ip or None,
            home_page_url=base,
            status_page_url=f"{base}/actuator/info",
            health_check_url=f"{base}/actuator/health",
        )
        _registered = True
    except Exception as exc:
        logger.warning("Enregistrement Eureka impossible (%s) : le service démarre sans Eureka", exc)


async def deregister() -> None:
    global _registered
    if _registered:
        await eureka_client.stop_async()
        _registered = False
