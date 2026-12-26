from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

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

    @property
    def database_url(self) -> str:
        return (
            f"postgresql+psycopg2://{self.db_user}:{self.db_password}"
            f"@{self.db_host}:{self.db_port}/{self.db_name}"
        )


settings = Settings()
