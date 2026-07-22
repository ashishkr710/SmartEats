# ─── Restaurant Service Dockerfile ────────────────────────────────────────────

FROM node:20-alpine AS builder

WORKDIR /app

# Install pnpm
RUN npm install -g pnpm@9

# Copy workspace manifests
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY services/restaurant-service/package.json ./services/restaurant-service/

RUN pnpm install --frozen-lockfile --filter @smarteats/restaurant-service

COPY tsconfig.base.json ./
COPY services/restaurant-service ./services/restaurant-service/

WORKDIR /app/services/restaurant-service
RUN pnpm run build

# ─── Production image ─────────────────────────────────────────────────────────
FROM node:20-alpine AS production

WORKDIR /app

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/services/restaurant-service/dist ./dist
COPY --from=builder /app/services/restaurant-service/package.json ./

EXPOSE 3003

HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD wget -qO- http://localhost:3003/api/v1/health || exit 1

CMD ["node", "dist/main"]
