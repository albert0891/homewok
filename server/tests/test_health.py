from fastapi.testclient import TestClient

from app.main import app

# Calls the app's code directly, inside the test. No server is started and
# nothing goes over the network.
client = TestClient(app)


def test_health_says_ok():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_unknown_address_is_not_found():
    response = client.get("/no-such-address")

    assert response.status_code == 404
