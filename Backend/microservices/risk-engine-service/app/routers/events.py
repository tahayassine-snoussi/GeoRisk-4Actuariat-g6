from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas import ClaimSettledEvent, EventResult, PreclaimDismissedEvent
from app.services import events as events_service

router = APIRouter(prefix="/events", tags=["events"])


@router.post("/claim-settled", response_model=EventResult)
def claim_settled(event: ClaimSettledEvent, db: Session = Depends(get_db)):
    """Simule l'événement claim.settled (futur message RabbitMQ du claims-service).

    Idempotent : le même event_id n'est traité qu'une fois.
    """
    return events_service.process_claim_settled(db, event)


@router.post("/preclaim-dismissed", response_model=EventResult)
def preclaim_dismissed(event: PreclaimDismissedEvent, db: Session = Depends(get_db)):
    """Simule l'événement claim.preclaim.dismissed du claims-service (idempotent).

    L'alerte passe en FALSE_ALARM à son expiration, si aucun sinistre n'est payé d'ici là.
    """
    return events_service.process_preclaim_dismissed(db, event)
