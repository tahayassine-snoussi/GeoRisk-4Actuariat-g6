"""Consommation des événements RabbitMQ reçus par MS5 (aujourd'hui : claim.settled de MS4).

Même organisation que les services Spring : une file durable par événement, branchée sur l'échange
topic « georisk.events », avec une file d'erreurs (DLQ) pour les messages impossibles à traiter.

  file  risk-engine.claim.settled      <- clé claim.settled
  DLQ   risk-engine.claim.settled.dlq  <- message illisible, zone inconnue, erreur inattendue

Le consommateur tourne dans un thread à part (pika n'est pas asynchrone) avec sa propre connexion.
Si RabbitMQ s'arrête, il se reconnecte tout seul toutes les 5 s. Si la base est indisponible,
le message est remis dans la file et réessayé plus tard (il n'est pas perdu).
"""
import json
import logging
import threading
import time

import pika
from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import sessionmaker

from app.config import settings
from app.schemas import ClaimSettledEvent
from app.services import events as events_service

logger = logging.getLogger(__name__)

CLAIM_SETTLED_KEY = "claim.settled"
CLAIM_SETTLED_QUEUE = "risk-engine.claim.settled"
CLAIM_SETTLED_DLQ = "risk-engine.claim.settled.dlq"

RECONNECT_DELAY_S = 5
RETRY_DELAY_S = 5

ACK, REJECT, RETRY = "ACK", "REJECT", "RETRY"


def handle_claim_settled(body: bytes, session_factory: sessionmaker) -> str:
    """Traite un message claim.settled. Retourne ACK (traité ou déjà traité), REJECT (-> DLQ) ou RETRY."""
    try:
        event = ClaimSettledEvent.model_validate(json.loads(body))
    except (ValueError, ValidationError) as exc:         # JSON invalide ou champ manquant
        logger.error("claim.settled illisible, envoyé en DLQ : %s | %r", exc, body[:300])
        return REJECT
    try:
        with session_factory() as db:
            result = events_service.process_claim_settled(db, event)
        logger.info("claim.settled %s : %s, zone %s, score %s, alertes confirmées %d",
                    event.event_id, result.status, result.zone_id, result.zone_score,
                    result.alerts_confirmed)
        return ACK
    except HTTPException as exc:                         # ex. zone inconnue (404)
        logger.error("claim.settled %s refusé, envoyé en DLQ : %s", event.event_id, exc.detail)
        return REJECT
    except OperationalError as exc:                      # base indisponible : on réessaiera
        logger.warning("claim.settled %s : base indisponible, nouvel essai dans %d s (%s)",
                       event.event_id, RETRY_DELAY_S, exc.__class__.__name__)
        return RETRY
    except Exception:
        logger.exception("claim.settled %s : erreur inattendue, envoyé en DLQ", event.event_id)
        return REJECT


def declare_topology(channel) -> None:
    """Déclarations idempotentes (mêmes paramètres que les services Spring)."""
    channel.exchange_declare(exchange=settings.rabbitmq_exchange, exchange_type="topic", durable=True)
    channel.queue_declare(queue=CLAIM_SETTLED_DLQ, durable=True)
    channel.queue_declare(queue=CLAIM_SETTLED_QUEUE, durable=True, arguments={
        "x-dead-letter-exchange": "",
        "x-dead-letter-routing-key": CLAIM_SETTLED_DLQ,
    })
    channel.queue_bind(queue=CLAIM_SETTLED_QUEUE, exchange=settings.rabbitmq_exchange,
                       routing_key=CLAIM_SETTLED_KEY)


class EventConsumer(threading.Thread):
    def __init__(self, session_factory: sessionmaker):
        super().__init__(name="rabbitmq-consumer", daemon=True)
        self.session_factory = session_factory
        self._stop_event = threading.Event()

    def stop(self) -> None:
        self._stop_event.set()

    def _on_message(self, channel, method, properties, body) -> None:
        outcome = handle_claim_settled(body, self.session_factory)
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
                channel.basic_consume(queue=CLAIM_SETTLED_QUEUE, on_message_callback=self._on_message)
                logger.info("Écoute de %s (file %s)", CLAIM_SETTLED_KEY, CLAIM_SETTLED_QUEUE)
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
