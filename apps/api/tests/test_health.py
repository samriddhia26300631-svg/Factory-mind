from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def client() -> TestClient:
    return TestClient(create_app(Settings(_env_file=None, database_url="sqlite:///:memory:", runner_enabled=False)))


def test_health_contract():
    response = client().get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "factorymind-api",
        "version": "0.1.0",
        "simulation_only": True,
    }


def test_allowed_browser_origin():
    response = client().options(
        "/api/v1/health",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"


def test_untrusted_browser_origin():
    response = client().options(
        "/api/v1/health",
        headers={
            "Origin": "https://untrusted.example",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers


def test_configured_origin():
    configured = TestClient(create_app(Settings(_env_file=None, database_url="sqlite:///:memory:", runner_enabled=False, cors_origins=["http://localhost:3001"])))
    response = configured.get("/api/v1/health", headers={"Origin": "http://localhost:3001"})
    assert response.headers["access-control-allow-origin"] == "http://localhost:3001"

