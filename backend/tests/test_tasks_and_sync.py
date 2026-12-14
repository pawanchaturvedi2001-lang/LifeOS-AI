from datetime import date, timedelta

from fastapi.testclient import TestClient


def test_task_crud_and_offline_sync(client: TestClient, auth_headers: dict):
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    created = client.post(
        "/api/tasks",
        headers=auth_headers,
        json={
            "title": "Submit Architecture Blueprint",
            "priority": "high",
            "due_date": tomorrow,
            "due_time": "17:00",
        },
    )
    assert created.status_code == 201
    task_id = created.json()["id"]

    listed = client.get("/api/tasks?priority=high", headers=auth_headers)
    assert listed.status_code == 200
    assert len(listed.json()) == 1

    updated = client.put(
        f"/api/tasks/{task_id}",
        headers=auth_headers,
        json={"status": "completed"},
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "completed"
    assert updated.json()["completed_at"] is not None

    sync_resp = client.post(
        "/api/tasks/sync",
        headers=auth_headers,
        json={
            "changes": [
                {
                    "client_id": "offline-mobile-1",
                    "title": "Captured offline on Android",
                    "priority": "urgent",
                    "status": "pending",
                    "source": "sync",
                }
            ]
        },
    )
    assert sync_resp.status_code == 200
    assert "offline-mobile-1" in sync_resp.json()["applied_client_ids"]
    titles = [t["title"] for t in sync_resp.json()["tasks"]]
    assert "Captured offline on Android" in titles

    deleted = client.delete(f"/api/tasks/{task_id}", headers=auth_headers)
    assert deleted.status_code == 200
