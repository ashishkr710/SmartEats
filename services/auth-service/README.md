# Auth Service
## SmartEats Authentication & Authorization Microservice

**Port**: 3001  
**Framework**: NestJS 10  
**Database**: PostgreSQL  
**Cache**: Redis  

---

## Overview

The Auth Service is responsible for:
- User registration and login
- JWT access token + refresh token issuance (with rotation)
- RBAC (Role-Based Access Control)
- Password reset via OTP
- Token blacklisting on logout
- Internal token verification for other services

---

## Architecture

```
src/
├── auth/
│   ├── auth.controller.ts       # REST endpoints
│   ├── auth.service.ts          # Business logic
│   ├── auth.module.ts           # Module definition
│   ├── decorators/              # @CurrentUser, @Roles
│   ├── dto/                     # Request/Response DTOs
│   ├── entities/                # TypeORM entities
│   ├── guards/                  # JWT, Roles guards
│   ├── interfaces/              # TypeScript interfaces
│   └── strategies/              # Passport JWT strategy
├── health/                      # Health check endpoint
├── shared/
│   ├── filters/                 # Global exception filter
│   ├── interceptors/            # Response interceptor
│   ├── kafka/                   # Kafka producer
│   ├── logger/                  # Pino structured logger
│   └── redis/                   # Redis client
├── config/                      # App/DB/JWT/Redis configs
├── database/
│   └── migrations/              # TypeORM migrations
└── main.ts                      # Entry point
```

---

## API Endpoints

| Method | Path                        | Auth     | Description                |
|--------|-----------------------------|----------|----------------------------|
| POST   | /api/v1/auth/register       | None     | Register new user          |
| POST   | /api/v1/auth/login          | None     | Login with credentials     |
| POST   | /api/v1/auth/refresh        | None     | Refresh access token       |
| POST   | /api/v1/auth/logout         | JWT      | Logout and revoke token    |
| POST   | /api/v1/auth/forgot-password| None     | Request OTP via email      |
| POST   | /api/v1/auth/reset-password | None     | Reset password with OTP    |
| GET    | /api/v1/auth/me             | JWT      | Get current user info      |
| POST   | /api/v1/auth/verify-token   | Internal | Verify JWT (for services)  |
| GET    | /api/v1/health              | None     | Health check               |

---

## Security Design

### Token Strategy
- **Access Token**: 15-minute TTL, JWT signed with HS256
- **Refresh Token**: 7-day TTL, stored as SHA-256 hash in PostgreSQL
- **Token Rotation**: Every refresh issues a new pair and revokes the old one
- **Token Family**: Tracks token lineage; reuse of an old refresh token revokes the entire family (protection against token theft)

### Rate Limiting
- Registration: 5 requests / minute per IP
- Login: 5 requests / minute per IP  
- Forgot Password: 3 requests / 5 minutes per IP

### Password Security
- bcrypt with cost factor 12
- Minimum 8 characters, requires uppercase + lowercase + number + special char
- Constant-time comparison to prevent timing attacks

---

## Development Setup

```bash
# Install dependencies
pnpm install

# Start infrastructure
docker-compose -f ../../docker-compose.infra.yml up -d postgres-auth redis kafka

# Run migrations
pnpm migrate

# Seed development data
pnpm seed

# Start in development mode
pnpm dev

# Access Swagger docs
open http://localhost:3001/api/docs
```

---

## Environment Variables

See root `.env.example` for all required variables. Required for this service:

```env
AUTH_SERVICE_PORT=3001
AUTH_DB_URL=postgresql://...
JWT_ACCESS_SECRET=...
JWT_REFRESH_SECRET=...
JWT_ACCESS_TTL=900
JWT_REFRESH_TTL=604800
BCRYPT_ROUNDS=12
REDIS_HOST=localhost
REDIS_PORT=6379
KAFKA_BROKERS=localhost:9092
```

---

## Testing

```bash
pnpm test            # Unit tests
pnpm test:cov        # Coverage report  
pnpm test:e2e        # Integration tests
```

Coverage targets: 80% lines, 80% functions, 70% branches

---

## Docker

```bash
# Build image
docker build -t smarteats/auth-service:latest .

# Run container
docker run -p 3001:3001 --env-file .env smarteats/auth-service:latest
```

---

## Kafka Events Published

| Topic                  | When                          |
|------------------------|-------------------------------|
| `user.created`         | On successful registration    |
| `notification.requested` | On forgot-password OTP     |
