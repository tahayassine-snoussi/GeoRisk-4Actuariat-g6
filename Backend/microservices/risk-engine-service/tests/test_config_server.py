import httpx
import pytest

from app.config import Settings

URL = "http://config-test:8888"


@pytest.fixture()
def config_server(monkeypatch):
    """Faux Config Server : garde les adresses appelées, renvoie le JSON de Spring Cloud Config."""
    called = []

    def get(url, timeout):
        called.append(url)
        return httpx.Response(200, request=httpx.Request("GET", url), json={"propertySources": [
            {"name": "docker", "source": {"rabbitmq_host": "rabbitmq"}},
            {"name": "default", "source": {"rabbitmq_host": "localhost", "risk_evaluation_interval_seconds": "60",
                                           "spring.rabbitmq.host": "ignore"}},
        ]})

    monkeypatch.setattr(httpx, "get", get)
    monkeypatch.setenv("CONFIG_SERVER_URL", URL)
    monkeypatch.setenv("CONFIG_PROFILE", "docker")
    monkeypatch.delenv("RABBITMQ_HOST", raising=False)
    monkeypatch.delenv("RISK_EVALUATION_INTERVAL_SECONDS", raising=False)
    return called


def test_reads_values_and_first_source_wins(config_server):
    settings = Settings(_env_file=None)
    assert config_server == [f"{URL}/risk-engine-service/docker"]
    assert settings.rabbitmq_host == "rabbitmq"
    assert settings.risk_evaluation_interval_seconds == 60


def test_environment_variable_has_priority(config_server, monkeypatch):
    monkeypatch.setenv("RABBITMQ_HOST", "mon-serveur")
    assert Settings(_env_file=None).rabbitmq_host == "mon-serveur"


def test_starts_without_config_server(config_server, monkeypatch):
    def refused(url, timeout):
        raise httpx.ConnectError("refused")

    monkeypatch.setattr(httpx, "get", refused)
    assert Settings(_env_file=None).risk_evaluation_interval_seconds == 3600
