# Build stage
FROM node:20-alpine AS builder

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app

# Copy workspace files
COPY package.json pnpm-workspace.yaml turbo.json ./
COPY packages/ ./packages/
COPY services/auth-service/package.json ./services/auth-service/

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source code
COPY services/auth-service/ ./services/auth-service/

# Build the service
RUN pnpm --filter @smarteats/auth-service build

# ─── Production stage ────────────────────────────────────────────────────────
FROM node:20-alpine AS production

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Create non-root user
RUN addgroup -g 1001 -S nodejs && adduser -S nestjs -u 1001

WORKDIR /app

# Copy workspace files
COPY package.json pnpm-workspace.yaml ./
COPY services/auth-service/package.json ./services/auth-service/

# Install production dependencies only
RUN pnpm install --prod --frozen-lockfile

# Copy built files
COPY --from=builder /app/services/auth-service/dist ./services/auth-service/dist

# Switch to non-root user
USER nestjs

WORKDIR /app/services/auth-service

EXPOSE 3001

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD wget --spider -q http://localhost:3001/api/health || exit 1

CMD ["node", "dist/main.js"]
