FROM node:22-slim

RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src
COPY public ./public

# Datadog serverless-init sidecar wrapper for Cloud Run APM traces & logs
COPY --from=datadog/serverless-init:1 /datadog-init /app/datadog-init

ENV NODE_ENV=production
ENV PORT=8080
ENV NODE_OPTIONS="--import dd-trace/initialize.mjs"
ENV DD_SERVICE=snack-quest
ENV DD_ENV=production
ENV DD_VERSION=1.0.0
ENV DD_SOURCE=nodejs
ENV DD_TRACE_ENABLED=true
ENV DD_LOGS_ENABLED=true
ENV DD_LOGS_INJECTION=true
ENV DD_LOGS_CONFIG_BATCH_WAIT=2

EXPOSE 8080

ENTRYPOINT ["/app/datadog-init"]
CMD ["node", "src/server.js"]
