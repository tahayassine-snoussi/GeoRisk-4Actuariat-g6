from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas import ClaimSettledEvent, EventResult
from app.services import events as events_service

router = APIRouter(prefix="/events", tags=["events"])


@router.post("/claim-settled", response_model=EventResult)
def claim_settled(event: ClaimSettledEvent, db: Session = Depends(get_db)):
    """Simule l'événement claim.settled (futur message RabbitMQ du claims-service).

    Idempotent : le même event_id n'est traité qu'une fois.
    """
    return events_service.process_claim_settled(db, event)
