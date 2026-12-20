# TODO

- [x] Zone model and CRUD
- [x] Weather client (`app/clients/`)
- [x] Risk score computation (`app/services/`)
- [x] Alerts (règle : ORANGE minimum sur 2 évaluations consécutives)
- [x] Événement claim.settled idempotent (ProcessedEvent)
- [x] Actuator (health, info, metrics)
- [x] Tests (pytest, SQLite en mémoire)
- [ ] Alembic migrations (remplace `create_all`)
- [x] RabbitMQ : publier `hazard.alert.issued` (MS5 -> MS2, MS4)
- [x] RabbitMQ : publier `risk.zone.updated` (MS5 -> MS3) quand le score change
- [x] RabbitMQ : consommer `claim.settled` (`app/consumer.py`)
- [ ] RabbitMQ : consommer `claim.preclaim.dismissed` (format à valider avec MS4)
- [ ] Confirmer seulement l'alerte `alertId` dans `process_claim_settled` (module alertes)
- [x] Planification : évaluation automatique (`app/scheduler.py`, `RISK_EVALUATION_INTERVAL_SECONDS`)
- [ ] Planification : récupérer la météo réelle avant chaque cycle (module ingestion météo)
- [ ] Tester `WEATHER_API_URL` contre l'API météo réelle
