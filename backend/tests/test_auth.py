from fastapi.testclient import TestClient


def test_register_login_me_and_logout(client: TestClient):
    reg = client.post(
        "/api/auth/register",
        json={
            "email": "priya@lifeos.ai",
            "full_name": "Priya Sharma",
            "password": "Password123",
            "preferred_language": "hi",
        },
    )
    assert reg.status_code == 201
    data = reg.json()
    assert data["user"]["email"] == "priya@lifeos.ai"
    token = data["access_token"]

    dup = client.post(
        "/api/auth/register",
        json={
            "email": "priya@lifeos.ai",
            "full_name": "Priya Duplicate",
            "password": "Password123",
        },
    )
    assert dup.status_code == 409

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["full_name"] == "Priya Sharma"

    updated = client.put(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
        json={"full_name": "Priya Verma", "preferred_language": "en"},
    )
    assert updated.status_code == 200
    assert updated.json()["full_name"] == "Priya Verma"

    logout = client.post(
        "/api/auth/logout",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert logout.status_code == 200

    after_logout = client.get(
        "/api/auth/me", headers={"Authorization": f"Bearer {token}"}
    )
    assert after_logout.status_code == 401


def test_forgot_and_reset_password(client: TestClient):
    client.post(
        "/api/auth/register",
        json={
            "email": "reset@lifeos.ai",
            "full_name": "Reset User",
            "password": "OldPassword1",
        },
    )
    forgot = client.post(
        "/api/auth/forgot-password",
        json={"email": "reset@lifeos.ai"},
    )
    assert forgot.status_code == 200
    reset_token = forgot.json()["reset_token"]
    assert reset_token

    reset = client.post(
        "/api/auth/reset-password",
        json={"token": reset_token, "new_password": "NewPassword2!"},
    )
    assert reset.status_code == 200

    bad_login = client.post(
        "/api/auth/login",
        json={"email": "reset@lifeos.ai", "password": "OldPassword1"},
    )
    assert bad_login.status_code == 401

    good_login = client.post(
        "/api/auth/login",
        json={"email": "reset@lifeos.ai", "password": "NewPassword2!"},
    )
    assert good_login.status_code == 200
