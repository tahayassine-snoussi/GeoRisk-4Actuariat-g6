import logging
from typing import Any

import httpx
from pydantic import Field
from pydantic_settings import BaseSettings, PydanticBaseSettingsSource, SettingsConfigDict

logger = logging.getLogger(__name__)


class ConfigServerSource(PydanticBaseSettingsSource):
    """Lit GET {CONFIG_SERVER_URL}/risk-engine-service/{CONFIG_PROFILE} (le même Config Server que les services Spring).

    Priorité : variable d'environnement > .env > Config Server > valeur par défaut.
    MS5 démarre même si le Config Server est absent.
    """

    def get_field_value(self, field, field_name):
        return None, field_name, False  # non utilisé : __call__ renvoie tout d'un coup

    def __call__(self) -> dict[str, Any]:
        fields = self.settings_cls.model_fields
        url = self.current_state.get("config_server_url", fields["config_server_url"].default)
        profile = self.current_state.get("config_profile", fields["config_profile"].default)
        if not url:
            return {}
        try:
            response = httpx.get(f"{url.rstrip('/')}/risk-engine-service/{profile}", timeout=3)
            response.raise_for_status()
            sources = response.json()["propertySources"]
        except (httpx.HTTPError, ValueError, KeyError) as exc:
            logger.warning("Config Server indisponible (%s) : .env et valeurs par défaut utilisés", exc)
            return {}
        values: dict[str, Any] = {}
        for source in reversed(sources):  # la première source est prioritaire : elle est appliquée en dernier
            values.update(source["source"])
        return {key: value for key, value in values.items() if key in fields}  # ignore les clés Spring communes


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Config Server ; vide = ne pas l'utiliser
    config_server_url: str = "http://localhost:8888"
    config_profile: str = "default"

    app_name: str = "risk-engine-service"
    app_version: str = "1.0.0"
    app_description: str = "Zones, météo, score de risque et alertes d'inondation"
    port: int = 8085

    db_host: str = "localhost"
    db_port: int = 5432
    db_name: str = "riskengine"
    db_user: str = "postgres"
    db_password: str = "postgres"
    # DEV uniquement : supprime et recrée toutes les tables au démarrage
    db_reset_on_start: bool = False

    eureka_url: str = "http://localhost:8761/eureka"
    instance_ip: str = ""

    # Évaluation périodique du risque (dossier : 1 h ; 60 s pour la démo)
    risk_scheduler_enabled: bool = True
    risk_evaluation_interval_seconds: int = Field(default=3600, ge=10)
    risk_evaluation_horizon_hours: int = Field(default=24, ge=1, le=72)
    # Avant chaque cycle : récupérer la vraie météo de chaque zone (seulement si WEATHER_API_URL est rempli)
    risk_fetch_weather: bool = True

    # RabbitMQ : publie risk.zone.updated et hazard.alert.issued, écoute claim.settled (même échange que Spring)
    rabbitmq_enabled: bool = True
    rabbitmq_host: str = "localhost"
    rabbitmq_port: int = 5672
    rabbitmq_user: str = "guest"
    rabbitmq_password: str = "guest"
    rabbitmq_exchange: str = "georisk.events"

    # Vide = météo SIMULATED. Sinon API de type Open-Meteo (voir app/clients/weather.py)
    weather_api_url: str = ""
    weather_api_key: str = ""

    @classmethod
    def settings_customise_sources(cls, settings_cls, init_settings, env_settings, dotenv_settings,
                                   file_secret_settings):
        return init_settings, env_settings, dotenv_settings, ConfigServerSource(settings_cls)

    @property
    def database_url(self) -> str:
        return (
            f"postgresql+psycopg2://{self.db_user}:{self.db_password}"
            f"@{self.db_host}:{self.db_port}/{self.db_name}"
        )


settings = Settings()
