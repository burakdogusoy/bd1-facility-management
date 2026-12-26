FROM node:22-alpine AS builder

WORKDIR /app

COPY frontend/package*.json ./

RUN if [ -f package-lock.json ]; then \
        npm ci --no-audit --no-fund; \
    else \
        npm install --no-audit --no-fund; \
    fi

COPY frontend/ ./

RUN npm run build


FROM nginxinc/nginx-unprivileged:stable-alpine

LABEL org.opencontainers.image.title="BD1 Frontend"
LABEL org.opencontainers.image.description="BD1 Facility Management Web Application"
LABEL org.opencontainers.image.authors="Burak Dogusoy"
LABEL org.opencontainers.image.licenses="Apache-2.0"
LABEL org.opencontainers.image.source="https://github.com/burakdogusoy/bd1-facility-management"

COPY --from=builder \
    /app/dist/ \
    /usr/share/nginx/html/

COPY frontend/nginx.conf \
    /etc/nginx/conf.d/default.conf

EXPOSE 8080

HEALTHCHECK --interval=30s \
    --timeout=5s \
    --start-period=10s \
    --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
