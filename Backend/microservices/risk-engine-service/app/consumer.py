"""Consommation des événements RabbitMQ reçus par MS5 de MS4 (claim.settled, claim.preclaim.dismissed).

Même organisation que les services Spring : une file durable par événement, branchée sur l'échange
topic « georisk.events », avec une file d'erreurs (DLQ) pour les messages impossibles à traiter.

  file  risk-engine.claim.settled             <- clé claim.settled
  file  risk-engine.claim.preclaim.dismissed  <- clé claim.preclaim.dismissed
  DLQ   <file>.dlq                            <- message illisible, zone inconnue, erreur inattendue

Le consommateur tourne dans un thread à part (pika n'est pas asynchrone) avec sa propre connexion.
Si RabbitMQ s'arrête, il se reconnecte tout seul toutes les 5 s. Si la base est indisponible,
le message est remis dans la file et réessayé plus tard (il n'est pas perdu).
"""
import json
import logging
import threading
import time
from collections.abc import Callable
from functools import partial
from typing import Any

import pika
from fastapi import HTTPException
from pydantic import BaseModel, ValidationError
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session, sessionmaker

from app.config import settings
from app.schemas import ClaimSettledEvent, EventResult, PreclaimDismissedEvent
from app.services import events as events_service

logger = logging.getLogger(__name__)

CLAIM_SETTLED_KEY = "claim.settled"
CLAIM_SETTLED_QUEUE = "risk-engine.claim.settled"
CLAIM_SETTLED_DLQ = "risk-engine.claim.settled.dlq"

PRECLAIM_DISMISSED_KEY = "claim.preclaim.dismissed"
PRECLAIM_DISMISSED_QUEUE = "risk-engine.claim.preclaim.dismissed"
PRECLAIM_DISMISSED_DLQ = "risk-engine.claim.preclaim.dismissed.dlq"

RECONNECT_DELAY_S = 5
RETRY_DELAY_S = 5

ACK, REJECT, RETRY = "ACK", "REJECT", "RETRY"


def _handle(name: str, body: bytes, session_factory: sessionmaker, schema: type[BaseModel],
            process: Callable[[Session, Any], EventResult]) -> str:
    """Traite un message. Retourne ACK (traité ou déjà traité), REJECT (-> DLQ) ou RETRY."""
    try:
        event = schema.model_validate(json.loads(body))
    except (ValueError, ValidationError) as exc:         # JSON invalide ou champ manquant
        logger.error("%s illisible, envoyé en DLQ : %s | %r", name, exc, body[:300])
        return REJECT
    try:
        with session_factory() as db:
            result = process(db, event)
        logger.info("%s traité : %s", name, result.model_dump(mode="json", exclude_none=True))
        return ACK
    except HTTPException as exc:                         # ex. zone inconnue (404)
        logger.error("%s %s refusé, envoyé en DLQ : %s", name, event.event_id, exc.detail)
        return REJECT
    except OperationalError as exc:                      # base indisponible : on réessaiera
        logger.warning("%s %s : base indisponible, nouvel essai dans %d s (%s)",
                       name, event.event_id, RETRY_DELAY_S, exc.__class__.__name__)
        return RETRY
    except Exception:
        logger.exception("%s %s : erreur inattendue, envoyé en DLQ", name, event.event_id)
        return REJECT


def handle_claim_settled(body: bytes, session_factory: sessionmaker) -> str:
    return _handle(CLAIM_SETTLED_KEY, body, session_factory, ClaimSettledEvent,
                   events_service.process_claim_settled)


def handle_preclaim_dismissed(body: bytes, session_factory: sessionmaker) -> str:
    return _handle(PRECLAIM_DISMISSED_KEY, body, session_factory, PreclaimDismissedEvent,
                   events_service.process_preclaim_dismissed)


# (clé de routage, file, file d'erreurs, traitement)
SUBSCRIPTIONS = (
    (CLAIM_SETTLED_KEY, CLAIM_SETTLED_QUEUE, CLAIM_SETTLED_DLQ, handle_claim_settled),
    (PRECLAIM_DISMISSED_KEY, PRECLAIM_DISMISSED_QUEUE, PRECLAIM_DISMISSED_DLQ, handle_preclaim_dismissed),
)


def declare_topology(channel) -> None:
    """Déclarations idempotentes (mêmes paramètres que les services Spring)."""
    channel.exchange_declare(exchange=settings.rabbitmq_exchange, exchange_type="topic", durable=True)
    for key, queue, dlq, _ in SUBSCRIPTIONS:
        channel.queue_declare(queue=dlq, durable=True)
        channel.queue_declare(queue=queue, durable=True, arguments={
            "x-dead-letter-exchange": "",
            "x-dead-letter-routing-key": dlq,
        })
        channel.queue_bind(queue=queue, exchange=settings.rabbitmq_exchange, routing_key=key)


class EventConsumer(threading.Thread):
    def __init__(self, session_factory: sessionmaker):
        super().__init__(name="rabbitmq-consumer", daemon=True)
        self.session_factory = session_factory
        self._stop_event = threading.Event()

    def stop(self) -> None:
        self._stop_event.set()

    def _on_message(self, handler, channel, method, properties, body) -> None:
        outcome = handler(body, self.session_factory)
        if outcome == ACK:
            channel.basic_ack(method.delivery_tag)
        elif outcome == REJECT:
            channel.basic_reject(method.delivery_tag, requeue=False)     # -> DLQ
        else:
            self._stop_event.wait(RETRY_DELAY_S)
            channel.basic_nack(method.delivery_tag, requeue=True)

    def run(self) -> None:
        while not self._stop_event.is_set():
            connection = None
            try:
                connection = pika.BlockingConnection(pika.ConnectionParameters(
                    host=settings.rabbitmq_host, port=settings.rabbitmq_port,
                    credentials=pika.PlainCredentials(settings.rabbitmq_user, settings.rabbitmq_password),
                    heartbeat=30, connection_attempts=1, socket_timeout=5))
                channel = connection.channel()
                declare_topology(channel)
                channel.basic_qos(prefetch_count=1)                         # un message à la fois
                for key, queue, _, handler in SUBSCRIPTIONS:
                    channel.basic_consume(queue=queue, on_message_callback=partial(self._on_message, handler))
                    logger.info("Écoute de %s (file %s)", key, queue)
                while not self._stop_event.is_set():
                    connection.process_data_events(time_limit=1)
            except Exception as exc:
                logger.warning("RabbitMQ indisponible (%s), nouvelle tentative dans %d s",
                               exc.__class__.__name__, RECONNECT_DELAY_S)
                self._stop_event.wait(RECONNECT_DELAY_S)
            finally:
                if connection is not None and connection.is_open:
                    try:
                        connection.close()
                    except Exception:
                        pass


def start(session_factory: sessionmaker) -> EventConsumer | None:
    if not settings.rabbitmq_enabled:
        logger.info("Consommateur RabbitMQ désactivé (RABBITMQ_ENABLED=false)")
        return None
    consumer = EventConsumer(session_factory)
    consumer.start()
    return consumer


def stop(consumer: EventConsumer | None) -> None:
    if consumer is not None:
        consumer.stop()
        consumer.join(timeout=5)
