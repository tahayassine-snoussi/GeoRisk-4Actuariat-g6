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
- [x] RabbitMQ : consommer `claim.preclaim.dismissed` (fausse alerte à l'expiration)
- [x] Confirmer seulement l'alerte `alertId`, même expirée, dans `process_claim_settled` (module alertes)
- [x] Planification : évaluation automatique (`app/scheduler.py`, `RISK_EVALUATION_INTERVAL_SECONDS`)
- [x] Planification : récupérer la météo réelle avant chaque cycle (`RISK_FETCH_WEATHER`, si `WEATHER_API_URL` est rempli)
- [x] Tester `WEATHER_API_URL` contre l'API météo réelle (Open-Meteo)
- [x] Route du dossier `POST /api/weather-simulations` (201, 400, 404)
- [x] Gateway : router `POST /api/weather-simulations` vers MS5
