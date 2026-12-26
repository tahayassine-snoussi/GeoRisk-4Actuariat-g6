# risk-engine-service (MS5)

Zones, météo, score de risque, alertes d'inondation. Python, FastAPI, PostgreSQL. Port 8085.

## Run

```bash
docker run -d --name riskdb -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=riskengine -p 5432:5432 postgres:16

python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env             # puis ajuster les valeurs
uvicorn app.main:app --host 0.0.0.0 --port 8085 --reload
```

Au premier démarrage : tables créées et **10 zones de démonstration (Z01..Z10)** insérées.

> **Ancienne table `zones`** (id entier) : `create_all` ne modifie pas une table existante.
> Mets `DB_RESET_ON_START=true` dans `.env`, démarre une fois, puis remets `false`.

- Swagger : http://localhost:8085/docs
- Health : http://localhost:8085/actuator/health
- Info : http://localhost:8085/actuator/info
- Metrics : http://localhost:8085/actuator/metrics
- Enregistré dans Eureka (`EUREKA_URL`) sous `RISK-ENGINE-SERVICE` ; le service démarre même si Eureka est absent.

## Modèle (diagramme de classes)

| Table | Contenu |
|---|---|
| `zones` | id `Z01..Z10`, name, center_lat/lon, altitude_m, river_distance_km, past_flood_count, **zone_score** (0..100), last_level (GREEN/YELLOW/ORANGE/RED), last_probability, claims_paid_total |
| `weather_readings` | zone_id, type (FORECAST/OBSERVED), source (REAL/SIMULATED), at, rain_mm |
| `hazard_alerts` | id, zone_id, level (ORANGE/RED), probability, valid_from/valid_to, outcome (PENDING/CONFIRMED/FALSE_ALARM) |
| `processed_events` | event_id, processed_at (idempotence) |

## Logique métier

1. **zone_score** (0..100) = `min(100, s0 + min(20, 5 × N))` (formule du dossier). `s0` (0..85, statique) : altitude basse, proximité d'un cours d'eau, inondations passées. `N` : alertes **CONFIRMED** des 12 derniers mois. Recalculé à la création/modification de la zone et après `claim.settled` ; le montant indemnisé est gardé pour information (`claims_paid_total`).
2. **Probabilité** (0..1) : pluie prévue cumulée sur l'horizon (24 h) / 100 mm, amplifiée par le score de la zone (x0.5 à x1).
3. **Niveau** : < 0.25 GREEN, < 0.5 YELLOW, < 0.75 ORANGE, sinon RED.
4. **Alerte** : créée si le niveau est au moins ORANGE sur **deux évaluations consécutives** (`last_level`). Pas de doublon tant qu'une alerte est active.
5. **Apprendre** : un `claim.settled` confirme l'alerte citée par `alertId`, même expirée, ou les alertes en attente de la zone s'il n'y en a pas (CONFIRMED), ce qui augmente `N` donc le score (+5 par alerte, +20 au plus) ; une alerte expirée sans sinistre devient FALSE_ALARM et ne compte pas. `GET /alerts/stats` donne la précision.

Les seuils et poids sont dans `app/services/scoring.py` : ce sont des valeurs de départ à ajuster avec le groupe.

## Endpoints

| Méthode | Chemin | Rôle |
|---|---|---|
| GET/POST | `/zones` | lister / créer (id auto Z11, Z12... si absent) |
| GET/PUT/DELETE | `/zones/{id}` | lire / modifier / supprimer |
| GET | `/zones/{id}/score` | `{zone_id, score}` pour le pricing-service |
| POST/GET | `/weather/readings` | ajouter / lister des relevés |
| POST | `/weather/fetch/{zone_id}` | récupérer la prévision (API ou simulée) |
| POST | `/risk/evaluate` · `/risk/evaluate/{zone_id}` | évaluer toutes les zones / une zone |
| POST | `/risk/simulate/{zone_id}?rain_mm=` | démo : prévision simulée + évaluation |
| GET | `/alerts` (`zone_id`, `outcome`, `active_only`) · `/alerts/{id}` · `/alerts/stats` | alertes |
| PATCH | `/alerts/{id}/outcome` | forcer un résultat |
| POST | `/alerts/close-expired` | expirées sans sinistre -> FALSE_ALARM |
| POST | `/events/claim-settled` | simule l'événement RabbitMQ du claims-service (idempotent) |
| POST | `/events/preclaim-dismissed` | simule `claim.preclaim.dismissed` (idempotent) |

## Évaluation automatique

Au démarrage, MS5 lance une tâche qui évalue toutes les zones (comme `POST /risk/evaluate`) toutes les
`RISK_EVALUATION_INTERVAL_SECONDS` secondes : 3600 d'après le dossier, **60 pour la démo**. Le premier cycle a lieu
après un intervalle. Une erreur sur une zone n'arrête pas le cycle. `GET /risk/scheduler` affiche le dernier
et le prochain cycle. `RISK_SCHEDULER_ENABLED=false` la désactive.

## Météo

- `WEATHER_API_URL` vide : pas de vraie météo ; la pluie vient de la simulation (démo).
- `WEATHER_API_URL=https://api.open-meteo.com/v1/forecast` (gratuit, sans clé) : avant chaque évaluation automatique,
  MS5 récupère la pluie heure par heure de chaque zone (`RISK_FETCH_WEATHER=true`). Une nouvelle prévision REAL
  **remplace** l'ancienne (pas de double comptage) ; les pluies simulées de la démo sont gardées. API en panne :
  l'évaluation se fait avec les prévisions déjà en base.
- Simulation (dossier) : `POST /api/weather-simulations` `{ "zoneId": "Z01", "rainMm": 120 }` -> 201, 400, 404
  (même effet que `POST /risk/simulate/{zone_id}?rain_mm=`).

## Événements RabbitMQ publiés

Échange topic `georisk.events` (le même que les services Spring), JSON en camelCase.

| Clé | Quand | Corps | Consommateur |
|---|---|---|---|
| `risk.zone.updated` | après le commit, si le score d'une zone change (création, modification, `claim.settled`) | `{ eventId, zoneId, score, previousScore, occurredAt }` | MS3 (cache `ZoneRiskCache`) |
| `hazard.alert.issued` | après le commit, à la création d'une alerte et si elle passe d'ORANGE à RED (même `alertId`) | `{ eventId, alertId, zoneId, hazard, level, probability, validFrom, validTo, occurredAt }` (dates UTC) | MS2 (signale les polices), MS4 (pré-sinistres si RED) |

## Événements RabbitMQ écoutés

| Clé | File (DLQ) | Corps attendu | Effet |
|---|---|---|---|
| `claim.settled` (MS4) | `risk-engine.claim.settled` (`.dlq`) | `{ eventId, claimId, zoneId, alertId, paidAmount }` | alerte `alertId` confirmée (même expirée), score recalculé, `risk.zone.updated` publié |
| `claim.preclaim.dismissed` (MS4) | `risk-engine.claim.preclaim.dismissed` (`.dlq`) | `{ eventId, claimId, zoneId, alertId }` | l'alerte devient FALSE_ALARM à son expiration, si aucun sinistre n'est payé d'ici là (la fermer pendant la pluie enverrait une nouvelle alerte) |

`app/consumer.py` : thread dédié, reconnexion automatique toutes les 5 s. Message illisible, zone inconnue ou
erreur inattendue -> DLQ ; base indisponible -> remis dans la file et réessayé. Un même `eventId` n'est traité qu'une fois.
`POST /events/claim-settled` reste disponible pour la démo (ancien format `event_id, zone_id, amount` ou format MS4).
`POST /events/preclaim-dismissed` fait de même pour un pré-sinistre écarté.

Publication « au mieux » (`app/messaging.py`) : si RabbitMQ est arrêté, on journalise sans faire échouer la requête.
Les zones de démonstration du premier démarrage ne sont pas publiées (MS3 a les mêmes). `RABBITMQ_ENABLED=false` désactive l'envoi.

## Gateway

La route MS5 doit laisser passer tous les chemins :

```properties
spring.cloud.gateway.server.webmvc.routes[3].predicates[0]=Path=/zones/**,/weather/**,/risk/**,/alerts/**,/events/**
```

## Tests

```bash
pytest
```

SQLite en mémoire : PostgreSQL, Eureka et RabbitMQ ne sont pas nécessaires.

## Structure

- `app/main.py` entrée (init DB, seed, Eureka, compteur de requêtes)
- `app/config.py` paramètres `.env` · `app/database.py` moteur/session
- `app/models.py` tables · `app/schemas.py` schémas Pydantic
- `app/routers/` routes : `zones`, `weather`, `risk`, `alerts`, `events`, `actuator`, `health`
- `app/services/` logique métier : `scoring` (calculs purs), `risk` (évaluation), `alerts`, `events`, `zones` (CRUD + seed)
- `app/clients/weather.py` client météo (simulé si `WEATHER_API_URL` vide)
- `app/metrics.py` compteurs pour `/actuator/metrics`
- `migrations/` Alembic (plus tard)
