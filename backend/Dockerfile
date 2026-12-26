FROM python:3.12-slim

LABEL org.opencontainers.image.title="BD1 Backend"
LABEL org.opencontainers.image.description="BD1 Facility Management API"
LABEL org.opencontainers.image.authors="Burak Dogusoy"
LABEL org.opencontainers.image.licenses="Apache-2.0"
LABEL org.opencontainers.image.source="https://github.com/burakdogusoy/bd1-facility-management"

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

RUN groupadd --system bd1 \
    && useradd --system --gid bd1 --create-home bd1

COPY backend/requirements.txt \
     backend/requirements-db.txt \
     /app/backend/

RUN python -m pip install \
    -r /app/backend/requirements-db.txt

COPY --chown=bd1:bd1 backend/ /app/backend/

USER bd1

EXPOSE 8000

HEALTHCHECK --interval=30s \
    --timeout=5s \
    --start-period=15s \
    --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=3)" || exit 1

CMD ["python", "-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
