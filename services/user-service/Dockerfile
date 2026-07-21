# ────────────────────────────────────────────────────────────────
# Build stage
# ────────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Copy workspace files for pnpm
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/types ./packages/types
COPY services/user-service ./services/user-service

RUN npm install -g pnpm && pnpm install --frozen-lockfile

WORKDIR /app/services/user-service
RUN pnpm build

# ────────────────────────────────────────────────────────────────
# Production stage
# ────────────────────────────────────────────────────────────────
FROM node:20-alpine AS production

WORKDIR /app/services/user-service

ENV NODE_ENV=production

COPY --from=builder /app/services/user-service/dist ./dist
COPY --from=builder /app/services/user-service/package.json ./
COPY --from=builder /app/node_modules ../../node_modules

RUN addgroup -g 1001 -S nodejs && adduser -S nestjs -u 1001
USER nestjs

EXPOSE 3002

HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3002/api/v1/health || exit 1

CMD ["node", "dist/main"]
