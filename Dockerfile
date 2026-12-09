# Production image: API and web app built once, run by scripts/start.mjs (migrations, API, next start).
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --no-audit --no-fund
COPY . .
# Next.js fixes the /api/v1 proxy target at build time; the API listens inside the container.
ENV API_URL=http://127.0.0.1:38581 \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1
# next start still reads next.config.ts (TypeScript), so the full dependency tree stays.
COPY --from=build --chown=node:node /app /app
RUN mkdir -p /app/inbox && chown node:node /app/inbox
USER node
EXPOSE 38580
CMD ["node", "scripts/start.mjs"]
