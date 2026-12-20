"""Publication des événements RabbitMQ de MS5.

Même échange que les services Spring : topic « georisk.events » (durable). Les messages sont en
JSON avec des noms de champs en camelCase, comme les autres événements du projet (policy.issued...).

Publication « au mieux », comme policy.issued dans MS2 : appelée APRÈS le commit, et si RabbitMQ
est arrêté on journalise sans faire échouer la requête HTTP. Limite connue : pas d'outbox,
l'événement est alors perdu (MS3 garde le dernier score connu et relit MS5 à chaque devis).
"""
import json
import logging
import uuid
from datetime import datetime, timezone

import pika

from app.config import settings

logger = logging.getLogger(__name__)

# MS5 -> MS3 : le score d'une zone a changé (MS3 met à jour son cache ZoneRiskCache)
ZONE_UPDATED_KEY = "risk.zone.updated"


def _publish(routing_key: str, payload: dict) -> bool:
    if not settings.rabbitmq_enabled:
        return False
    try:
        params = pika.ConnectionParameters(
            host=settings.rabbitmq_host, port=settings.rabbitmq_port,
            credentials=pika.PlainCredentials(settings.rabbitmq_user, settings.rabbitmq_password),
            connection_attempts=1, socket_timeout=2, blocked_connection_timeout=2)
        connection = pika.BlockingConnection(params)
        try:
            channel = connection.channel()
            # Déclaration idempotente : mêmes paramètres que TopicExchange(name, true, false) côté Spring
            channel.exchange_declare(exchange=settings.rabbitmq_exchange,
                                     exchange_type="topic", durable=True)
            channel.basic_publish(
                exchange=settings.rabbitmq_exchange, routing_key=routing_key,
                body=json.dumps(payload).encode("utf-8"),
                properties=pika.BasicProperties(
                    content_type="application/json",   # lu par le JacksonJsonMessageConverter de Spring
                    content_encoding="UTF-8",
                    delivery_mode=2,                   # message persistant
                    message_id=payload.get("eventId")))
        finally:
            connection.close()
        logger.info("%s publié : %s", routing_key, payload)
        return True
    except Exception as exc:  # RabbitMQ arrêté, identifiants faux... : la requête ne doit pas échouer
        logger.error("Échec de publication de %s (%s) : %s", routing_key, payload, exc)
        return False


def publish_zone_updated(zone_id: str, score: int, previous_score: int | None) -> bool:
    """risk.zone.updated : { eventId, zoneId, score, previousScore, occurredAt }."""
    return _publish(ZONE_UPDATED_KEY, {
        "eventId": str(uuid.uuid4()),
        "zoneId": zone_id,
        "score": score,
        "previousScore": previous_score,
        "occurredAt": datetime.now(timezone.utc).isoformat(),
    })
