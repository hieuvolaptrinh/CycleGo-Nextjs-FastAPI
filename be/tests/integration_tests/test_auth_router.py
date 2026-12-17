from app.core.config import configs


def test_sign_up_and_sign_in(client, monkeypatch):
    monkeypatch.setattr(configs, "SECRET_KEY", "jwt-key-for-tests")
    credentials = {"email": "rider@example.com", "password": "test-password"}
    response = client.post(
        "/api/v1/auth/sign-up", data={**credentials, "phone_number": "0123456789"}
    )
    assert response.status_code == 201
    registered = response.json()["data"]["user_info"]
    assert registered["email"] == credentials["email"]
    assert registered["id"] > 0

    response = client.post("/api/v1/auth/sign-in", json=credentials)
    assert response.status_code == 200
    signed_in = response.json()["data"]
    assert signed_in["user_info"] == registered
    assert signed_in["access_token"]
