from fastapi.testclient import TestClient
from backend.main import app, facilities, tasks

def test_task_lifecycle():
    facilities.clear()
    tasks.clear()
    with TestClient(app) as client:
        assert client.get("/health").json() == {"status": "ok"}
        response = client.post("/facilities", json={"name": "Demo building"})
        assert response.status_code == 201
        facility_id = response.json()["id"]
        response = client.post("/tasks", json={"facility_id": facility_id, "title": "Inspect lobby"})
        assert response.status_code == 201
        task_id = response.json()["id"]
        assert client.patch(f"/tasks/{task_id}/status", params={"status": "done"}).json()["status"] == "done"
        assert client.get("/tasks").json()[0]["status"] == "done"

def test_unknown_facility():
    with TestClient(app) as client:
        assert client.post("/tasks", json={"facility_id": "missing", "title": "Inspect"}).status_code == 404
