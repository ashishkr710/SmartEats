# Architecture Guide
# SmartEats – AI-Powered Distributed Food Delivery Platform

**Version**: 1.0.0  
**Date**: 2026-07-21

---

## Core Architectural Principles

SmartEats is built on six foundational principles:

### 1. Clean Architecture

Each service follows Clean Architecture with clear layers:

```
┌────────────────────────────────────────┐
│          Infrastructure Layer          │  ← NestJS, TypeORM, Kafka, Redis
│   ┌────────────────────────────────┐   │
│   │      Application Layer         │   │  ← Controllers, Use Cases
│   │  ┌──────────────────────────┐  │   │
│   │  │     Domain Layer         │  │   │  ← Entities, Domain Services
│   │  │  ┌────────────────────┐  │  │   │
│   │  │  │   Core/Shared      │  │  │   │  ← Interfaces, Types
│   │  │  └────────────────────┘  │  │   │
│   │  └──────────────────────────┘  │   │
│   └────────────────────────────────┘   │
└────────────────────────────────────────┘
```

**Rule**: Dependencies point inward only. Domain never depends on Infrastructure.

### 2. Domain-Driven Design (DDD)

Each service maps to a **Bounded Context**:

| Service           | Domain           | Aggregate Roots    |
|-------------------|------------------|--------------------|
| auth-service      | Identity         | UserAuth           |
| user-service      | User             | Customer, Driver   |
| restaurant-service| Catalog          | Restaurant, Menu   |
| order-service     | Orders           | Order, Cart        |
| delivery-service  | Delivery         | Delivery           |
| ai-service        | Intelligence     | Conversation       |

### 3. Event-Driven Architecture

Services communicate **asynchronously** via Kafka events. No direct database access between services.

```
Direct HTTP: Used for synchronous queries (validation, reads)
Kafka Events: Used for state changes and notifications
WebSockets: Used for real-time updates (location, status)
```

### 4. SOLID Principles

- **S** — Each class has one responsibility (Service ≠ Controller ≠ Repository)
- **O** — Open for extension (AI Provider abstraction)
- **L** — Subtypes are substitutable (Strategy pattern for AI providers)
- **I** — Fine-grained interfaces (Repository interfaces per aggregate)
- **D** — Depend on abstractions (inject interfaces, not concrete classes)

### 5. Resilience Patterns

| Pattern          | Where Used                           | Implementation      |
|------------------|--------------------------------------|---------------------|
| Circuit Breaker  | All HTTP inter-service calls         | opossum library     |
| Retry + Backoff  | Kafka consumers, external APIs       | Custom decorator    |
| Idempotency      | Order placement, payment webhooks    | Redis key check     |
| Outbox Pattern   | Order service Kafka publishing       | Debezium CDC        |
| Saga             | Distributed order transaction        | Choreography-based  |
| Dead Letter Queue| All Kafka consumer failures          | Native Kafka        |
| Graceful Shutdown| All services                         | NestJS lifecycle    |

### 6. Observability First

Every service includes from day one:
- Structured JSON logging (Pino)
- OpenTelemetry auto-instrumentation
- Prometheus metrics endpoint
- Health check endpoints (liveness + readiness)
- Correlation ID propagation

---

## Feature-First Folder Structure

Each service follows this structure:

```
src/
├── [feature-name]/             # e.g., auth/, orders/, menu/
│   ├── [feature].controller.ts
│   ├── [feature].service.ts
│   ├── [feature].module.ts
│   ├── dto/                    # Data Transfer Objects
│   ├── entities/               # TypeORM entities
│   ├── interfaces/             # TypeScript interfaces
│   ├── guards/                 # Auth guards
│   ├── decorators/             # Custom decorators
│   └── __tests__/              # Unit tests (co-located)
├── shared/                     # Cross-feature utilities
│   ├── filters/                # Exception filters
│   ├── interceptors/           # Response interceptors
│   ├── pipes/                  # Validation pipes
│   ├── logger/                 # Logging service
│   ├── redis/                  # Redis client
│   └── kafka/                  # Kafka producer
├── config/                     # Configuration files
├── database/                   # Migrations, seeds
├── health/                     # Health check module
└── main.ts                     # Entry point
```

**Why feature-first over layer-first?**

Feature-first (auth/, orders/) scales better than layer-first (controllers/, services/). When you add a new feature, all related files are in one place. When you delete a feature, you delete one folder.

---

## Inter-Service Communication

```
            Sync (REST)              Async (Kafka)
            ────────────             ─────────────
Auth → *    Token validation         user.created
User → *    Profile reads            user.updated
Order → Restaurant  Inventory check  order.created
Order → *   -                        payment.completed
Delivery → *  -                      driver.assigned
AI → *      Recommendations          fraud.detected
```

### HTTP Client Configuration

All inter-service HTTP calls use:
1. **Circuit breaker** (opossum) — opens after 5 failures in 60s
2. **Retry** — 3 attempts with exponential backoff
3. **Timeout** — 5 second default
4. **Correlation ID** — propagated via headers

---

## Shared Packages (`/packages`)

| Package             | Purpose                                        |
|---------------------|------------------------------------------------|
| `@smarteats/common` | Shared decorators, pipes, filters, interceptors|
| `@smarteats/types`  | Shared TypeScript types, DTOs, interfaces      |
| `@smarteats/logger` | Pino structured logger wrapper                 |
| `@smarteats/kafka`  | Typed Kafka producer/consumer abstraction      |
| `@smarteats/redis`  | ioredis wrapper with typed helpers             |
| `@smarteats/auth`   | JWT utilities, auth guards (reusable)          |
| `@smarteats/database` | Base entity class, migration utilities       |

---

## Scaling Considerations

### What scales vertically (more CPU/RAM)
- AI Service (inference workload)
- Elasticsearch nodes

### What scales horizontally (more replicas)
- All NestJS services (stateless)
- Kafka consumers (via consumer groups)
- Redis (cluster mode)
- PostgreSQL (read replicas)

### What requires sharding at extreme scale
- PostgreSQL orders table (by customer_id or date range)
- Kafka topics (by region)
- Redis (city-level geo isolation)

---

*End of ARCHITECTURE.md v1.0.0*
