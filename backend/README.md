# BD1 API — development prototype

Run from the repository root:

```sh
python -m pip install -r backend/requirements.txt
python -m uvicorn backend.main:app --reload
```

Open http://127.0.0.1:8000/docs to create facilities and tasks and update task status.

This prototype uses volatile in-memory storage and has no authentication. Do not deploy publicly or enter real personnel data. PostgreSQL, authentication, fault reporting and the frontend are planned, not implemented.
