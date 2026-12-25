"""Initial BD1 API prototype. In-memory storage; not for production."""
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from typing import Literal
from uuid import uuid4

app = FastAPI(title="BD1 Facility Management", version="0.1.0-dev")
facilities = {}
tasks = {}

class Facility(BaseModel):
    name: str = Field(min_length=1, max_length=200)

class Task(BaseModel):
    facility_id: str
    title: str = Field(min_length=1, max_length=200)
    status: Literal["open", "in_progress", "done"] = "open"

@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/facilities", status_code=201)
def create_facility(data: Facility):
    key = str(uuid4())
    facilities[key] = {"id": key, **data.model_dump()}
    return facilities[key]

@app.get("/facilities")
def list_facilities():
    return list(facilities.values())

@app.post("/tasks", status_code=201)
def create_task(data: Task):
    if data.facility_id not in facilities:
        raise HTTPException(404, "Facility not found")
    key = str(uuid4())
    tasks[key] = {"id": key, **data.model_dump()}
    return tasks[key]

@app.get("/tasks")
def list_tasks():
    return list(tasks.values())

@app.patch("/tasks/{task_id}/status")
def update_status(task_id: str, status: Literal["open", "in_progress", "done"]):
    if task_id not in tasks:
        raise HTTPException(404, "Task not found")
    tasks[task_id]["status"] = status
    return tasks[task_id]
