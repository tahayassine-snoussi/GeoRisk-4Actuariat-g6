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

    # RabbitMQ : publication de risk.zone.updated (même échange topic que les services Spring)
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
