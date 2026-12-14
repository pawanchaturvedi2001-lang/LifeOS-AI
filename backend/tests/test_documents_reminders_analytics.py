from fastapi.testclient import TestClient


def test_document_upload_ocr_and_confirm_tasks(client: TestClient, auth_headers: dict):
    sample_notes = (
        b"CS401 Final Project Submission Deadline: 2026-12-20 at 5:00 PM\n"
        b"Prepare sprint demo slides by tomorrow 10:00 AM\n"
    )
    upload = client.post(
        "/api/documents/upload",
        headers=auth_headers,
        files={"file": ("syllabus_notes.txt", sample_notes, "text/plain")},
    )
    assert upload.status_code == 201
    doc = upload.json()
    assert len(doc["suggested_tasks"]) >= 2

    confirm = client.post(
        f"/api/documents/{doc['id']}/confirm-tasks",
        headers=auth_headers,
        json={"tasks": doc["suggested_tasks"]},
    )
    assert confirm.status_code == 200
    assert len(confirm.json()["created_tasks"]) >= 2


def test_location_reminders_geofencing_and_analytics(
    client: TestClient, auth_headers: dict
):
    rem = client.post(
        "/api/reminders",
        headers=auth_headers,
        json={
            "title": "Pick up lab kit",
            "reminder_type": "location",
            "location_name": "Campus Innovation Lab",
            "latitude": 28.6139,
            "longitude": 77.2090,
            "radius_meters": 250,
            "trigger_on": "enter",
        },
    )
    assert rem.status_code == 201

    far_check = client.post(
        "/api/reminders/check-location",
        headers=auth_headers,
        json={"latitude": 28.7000, "longitude": 77.3000},
    )
    assert far_check.status_code == 200
    assert len(far_check.json()["triggered"]) == 0

    near_check = client.post(
        "/api/reminders/check-location",
        headers=auth_headers,
        json={"latitude": 28.6141, "longitude": 77.2091},
    )
    assert near_check.status_code == 200
    assert len(near_check.json()["triggered"]) == 1

    overview = client.get("/api/analytics/overview", headers=auth_headers)
    assert overview.status_code == 200
    assert "completion_percentage" in overview.json()

    weekly = client.get("/api/analytics/weekly", headers=auth_headers)
    assert weekly.status_code == 200
    assert len(weekly.json()["days"]) == 7

    activity = client.get("/api/analytics/activity", headers=auth_headers)
    assert activity.status_code == 200
    assert len(activity.json()) >= 1
