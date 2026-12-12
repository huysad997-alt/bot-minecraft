FROM node:24-bookworm-slim

ENV PYTHONUNBUFFERED=1 \
    NPM_CONFIG_UPDATE_NOTIFIER=false \
    AUTH_CACHE_DIR=/data/minecraft-auth

RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY main.py bot.js ./
RUN mkdir -p /data/minecraft-auth

CMD ["python3", "main.py"]
