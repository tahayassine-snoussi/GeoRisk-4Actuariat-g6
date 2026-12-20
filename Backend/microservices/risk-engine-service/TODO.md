# TODO

- [x] Zone model and CRUD
- [x] Weather client (`app/clients/`)
- [x] Risk score computation (`app/services/`)
- [x] Alerts (règle : ORANGE minimum sur 2 évaluations consécutives)
- [x] Événement claim.settled idempotent (ProcessedEvent)
- [x] Actuator (health, info, metrics)
- [x] Tests (pytest, SQLite en mémoire)
- [ ] Alembic migrations (remplace `create_all`)
- [ ] RabbitMQ : publier `HazardAlertIssued` (voir TODO dans `app/services/risk.py`)
- [x] RabbitMQ : publier `risk.zone.updated` (MS5 -> MS3) quand le score change
- [ ] RabbitMQ : consommer `claim.settled` (appeler `events.process_claim_settled`)
- [x] Planification : évaluation automatique (`app/scheduler.py`, `RISK_EVALUATION_INTERVAL_SECONDS`)
- [ ] Planification : récupérer la météo réelle avant chaque cycle (module ingestion météo)
- [ ] Tester `WEATHER_API_URL` contre l'API météo réelle
