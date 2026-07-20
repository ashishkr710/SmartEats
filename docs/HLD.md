# High-Level Design (HLD)
# SmartEats – AI-Powered Distributed Food Delivery Platform

**Version**: 1.0.0  
**Date**: 2026-07-21  
**Status**: Approved

---

## 1. System Overview

SmartEats is a **cloud-native, event-driven, microservices-based** food delivery platform. The system is designed to handle **10 million daily active users**, **1 million daily orders**, and **100,000 concurrent WebSocket connections** for real-time tracking.

The architecture prioritizes:
- **High availability** (99.9% SLA)
- **Horizontal scalability** (stateless services)
- **Resilience** (circuit breakers, retries, dead letter queues)
- **Observability** (distributed tracing, structured logging, metrics)

---

## 2. Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENTS                                         │
│  ┌──────────────┐  ┌──────────────────┐  ┌─────────────────────────────┐   │
│  │  Customer    │  │   Restaurant     │  │     Admin Panel             │   │
│  │  Web/PWA     │  │   Dashboard      │  │     Web App                 │   │
│  └──────┬───────┘  └────────┬─────────┘  └──────────────┬──────────────┘   │
└─────────┼───────────────────┼────────────────────────────┼──────────────────┘
          │ HTTPS             │ HTTPS                      │ HTTPS
          ▼                   ▼                            ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          API GATEWAY (Kong)                                  │
│  • Rate Limiting (per IP / per user)                                        │
│  • JWT Validation                                                           │
│  • Request Routing                                                          │
│  • SSL Termination                                                          │
│  • Request Logging                                                          │
│  • API Versioning                                                           │
└────────────────────────────────┬────────────────────────────────────────────┘
                                 │
         ┌───────────────────────┼───────────────────────────┐
         │                       │                           │
         ▼                       ▼                           ▼
┌─────────────────┐  ┌─────────────────────┐  ┌─────────────────────────┐
│  Auth Service   │  │    User Service      │  │   Restaurant Service    │
│  (Port: 3001)   │  │    (Port: 3002)      │  │   (Port: 3003)          │
│  ┌───────────┐  │  │  ┌───────────────┐  │  │  ┌───────────────────┐  │
│  │ Passport  │  │  │  │ TypeORM       │  │  │  │ Elasticsearch     │  │
│  │ JWT       │  │  │  │ PostgreSQL    │  │  │  │ PostGIS           │  │
│  │ RBAC      │  │  │  │ S3 Avatars   │  │  │  │ Redis Cache       │  │
│  └───────────┘  │  │  └───────────────┘  │  │  └───────────────────┘  │
└─────────┬───────┘  └──────────┬──────────┘  └────────────┬────────────┘
          │                     │                           │
         ┌┼─────────────────────┼───────────────────────────┼┐
         ││                     ▼                           ││
         ││          ┌─────────────────────┐               ││
         ││          │    Order Service     │               ││
         ││          │    (Port: 3004)      │               ││
         ││          │  ┌───────────────┐  │               ││
         ││          │  │ Saga Pattern  │  │               ││
         ││          │  │ Idempotency   │  │               ││
         ││          │  │ Stripe        │  │               ││
         ││          │  │ Redis Cart    │  │               ││
         ││          │  └───────────────┘  │               ││
         ││          └──────────┬──────────┘               ││
         ││                     │                           ││
         │└─────────────────────▼───────────────────────────┘│
         └──────────────────────▼────────────────────────────┘
                                │
                ┌───────────────┴────────────────┐
                │                                │
                ▼                                ▼
   ┌─────────────────────┐          ┌─────────────────────┐
   │  Delivery Service   │          │     AI Service      │
   │  (Port: 3005)       │          │     (Port: 3006)    │
   │  ┌───────────────┐  │          │  ┌───────────────┐  │
   │  │ Redis GEO     │  │          │  │ OpenAI        │  │
   │  │ WebSockets    │  │          │  │ LangChain.js  │  │
   │  │ Worker Threads│  │          │  │ pgvector      │  │
   │  │ BullMQ        │  │          │  │ MongoDB       │  │
   │  └───────────────┘  │          │  └───────────────┘  │
   └──────────┬──────────┘          └──────────┬──────────┘
              │                                │
              └────────────────┬───────────────┘
                               │
              ┌────────────────▼───────────────┐
              │         Apache Kafka            │
              │                                │
              │  Topics:                       │
              │  • order.created               │
              │  • order.confirmed             │
              │  • payment.completed           │
              │  • restaurant.accepted         │
              │  • driver.assigned             │
              │  • order.delivered             │
              │  • user.updated               │
              │  • fraud.detected              │
              └───────────────┬────────────────┘
                              │
              ┌───────────────┼────────────────┐
              │               │                │
              ▼               ▼                ▼
   ┌─────────────────┐ ┌──────────────┐ ┌────────────────┐
   │Notification Svc │ │Analytics Svc │ │  AI Service    │
   │(Port: 3007)     │ │(Port: 3008)  │ │ (Consumer)     │
   │• Email/SMS/Push │ │• ClickHouse  │ │                │
   │• Bull Queue     │ │• Real-time   │ │                │
   │• DLQ            │ │• Dashboards  │ │                │
   └─────────────────┘ └──────────────┘ └────────────────┘
```

---

## 3. Technology Decisions

### 3.1 Why NestJS?

**Decision**: NestJS over Express.js or Fastify for all backend services.

| Criterion         | NestJS | Express | Fastify |
|-------------------|--------|---------|---------|
| TypeScript Native | ✅      | ❌       | ✅       |
| DI Container      | ✅      | ❌       | ❌       |
| Module System     | ✅      | ❌       | ❌       |
| Swagger Auto-gen  | ✅      | Manual  | Plugin  |
| Microservice Mode | ✅      | ❌       | ❌       |
| Testing Support   | ✅      | Manual  | Manual  |

NestJS provides an **enterprise-grade application framework** that enforces clean architecture patterns, dependency injection, and modular design out of the box. This reduces boilerplate and enforces consistency across 8 services.

**ADR Reference**: [ADR-001: NestJS as Backend Framework](ADR/ADR-001-nestjs.md)

### 3.2 Why Apache Kafka?

**Decision**: Kafka over RabbitMQ for inter-service messaging.

| Criterion            | Kafka      | RabbitMQ   |
|----------------------|------------|------------|
| Throughput           | Millions/s | ~50k/s     |
| Message Retention    | ✅ (days)   | ❌ (TTL)    |
| Replay               | ✅          | ❌          |
| Consumer Groups      | ✅          | ❌          |
| Partitioning         | ✅          | Limited    |
| Event Sourcing Ready | ✅          | ❌          |

Kafka's **log-based architecture** enables event replay, which is critical for order history, analytics, and audit trails. The ability to add new consumers (AI, Analytics) without modifying producers is essential for extensibility.

**ADR Reference**: [ADR-002: Kafka vs RabbitMQ](ADR/ADR-002-kafka.md)

### 3.3 Why Redis for Driver GEO Search?

**Decision**: Redis GEO over PostGIS for real-time driver location.

| Criterion         | Redis GEO | PostGIS   |
|-------------------|-----------|-----------|
| Latency           | < 1ms     | ~10-50ms  |
| Real-time Updates | ✅         | ❌         |
| Write Throughput  | Very High | Moderate  |
| Persistence       | ❌ (TTL)   | ✅         |
| Radius Search     | ✅         | ✅         |

Driver locations are **ephemeral and high-frequency** (updated every 5 seconds). Redis GEO's `GEORADIUS` command provides sub-millisecond radius search, which is critical for real-time driver dispatch.

**ADR Reference**: [ADR-003: Redis GEO for Driver Search](ADR/ADR-003-redis-geo.md)

### 3.4 Why PostgreSQL per Service?

**Decision**: Database-per-service pattern (PostgreSQL) over shared database.

| Criterion         | DB-per-Service | Shared DB  |
|-------------------|----------------|------------|
| Service Isolation | ✅              | ❌          |
| Independent Scale | ✅              | ❌          |
| Tech Flexibility  | ✅              | ❌          |
| Deployment        | Independent    | Coupled    |
| Join Complexity   | No joins (API) | Simple     |

Each service owns its data. Cross-service data access is done via **API calls** or **Kafka events**, not database joins. This enforces bounded contexts.

**ADR Reference**: [ADR-004: Database Per Service](ADR/ADR-004-db-per-service.md)

---

## 4. Data Flow: Order Placement

```
Customer App                API Gateway             Order Service
    │                           │                        │
    │──POST /orders/checkout────▶│                        │
    │                           │──validate JWT──────────▶│
    │                           │                        │──validate cart (Redis)
    │                           │                        │──check inventory (REST-SVC)
    │                           │                        │──apply coupon
    │                           │                        │──charge Stripe
    │                           │                        │──save order (PostgreSQL)
    │                           │                        │──publish OrderCreated (Kafka)
    │                           │◀──201 Created──────────│
    │◀──order confirmed──────────│                        │
    │                           │                        │
                                                         │
                  ┌──────────────────────────────────────┘
                  │     Kafka: order.created
                  ▼
    ┌─────────────────┐    ┌──────────────┐    ┌────────────────┐
    │  Notification   │    │  Restaurant  │    │  AI Service    │
    │  Service        │    │  Service     │    │ (fraud check)  │
    │  (send email)   │    │  (notify     │    │                │
    │                 │    │   restaurant)│    │                │
    └─────────────────┘    └──────────────┘    └────────────────┘
```

---

## 5. Real-Time Delivery Tracking

```
Driver App                  Delivery Service              Customer App
    │                           │                               │
    │──WebSocket connect────────▶│                               │
    │                           │                               │
    │──location update (5s)─────▶│                               │
    │                           │──GEOADD (Redis)               │
    │                           │──broadcast to room────────────▶│
    │                           │                               │──update map
    │                           │──recalculate ETA──────────────▶│
    │                           │                               │
```

---

## 6. AI Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                        AI Service                            │
│                                                              │
│  ┌──────────────────┐    ┌──────────────────────────────┐   │
│  │  Provider        │    │    Feature Modules           │   │
│  │  Abstraction     │    │                              │   │
│  │                  │    │  • NLSearchModule            │   │
│  │  ┌────────────┐  │    │  • RecommendationModule      │   │
│  │  │ OpenAI     │  │    │  • SmartCartModule           │   │
│  │  │ Provider   │  │    │  • ETAPredictionModule       │   │
│  │  └────────────┘  │    │  • FraudDetectionModule      │   │
│  │  ┌────────────┐  │    │  • AnalyticsModule           │   │
│  │  │ Anthropic  │  │    │  • SupportChatModule         │   │
│  │  │ Provider   │  │    │                              │   │
│  │  └────────────┘  │    └──────────────────────────────┘   │
│  │  ┌────────────┐  │                                        │
│  │  │ Gemini     │  │    ┌──────────────────────────────┐   │
│  │  │ Provider   │  │    │  Infrastructure              │   │
│  │  └────────────┘  │    │                              │   │
│  └──────────────────┘    │  • Vector DB (pgvector)      │   │
│                          │  • Conversation Store (Mongo) │   │
│                          │  • Prompt Manager             │   │
│                          │  • Rate Limiter               │   │
│                          │  • Streaming Handler          │   │
│                          └──────────────────────────────┘   │
└──────────────────────────────────────────────────────────────┘
```

---

## 7. Observability Architecture

```
All Services
    │
    │──OpenTelemetry SDK (auto-instrumentation)
    │
    ├──▶ Traces ──────▶ Jaeger (distributed tracing)
    ├──▶ Metrics ─────▶ Prometheus ──▶ Grafana dashboards
    └──▶ Logs ─────────▶ Pino (JSON) ──▶ ELK Stack
```

Every service exports:
- `/health` — liveness probe
- `/health/ready` — readiness probe
- `/metrics` — Prometheus format

---

## 8. Deployment Architecture (Kubernetes)

```
┌─────────────────────────────────────────────────────────────┐
│                    AWS EKS Cluster                           │
│                                                             │
│  ┌────────────────┐    ┌──────────────────────────────┐    │
│  │  Ingress       │    │        Namespaces            │    │
│  │  (NGINX)       │    │                              │    │
│  │                │    │  • smarteats-prod            │    │
│  │  TLS/SSL       │    │  • smarteats-staging         │    │
│  │  Cert-Manager  │    │  • monitoring                │    │
│  │  Route Rules   │    │  • kafka                     │    │
│  └────────────────┘    └──────────────────────────────┘    │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  Service Deployments (HPA enabled)                   │  │
│  │                                                      │  │
│  │  auth-svc:   2-10 replicas  (CPU: 70%)              │  │
│  │  user-svc:   2-8  replicas  (CPU: 70%)              │  │
│  │  rest-svc:   2-15 replicas  (CPU: 60%)              │  │
│  │  order-svc:  3-20 replicas  (CPU: 70%)              │  │
│  │  del-svc:    2-10 replicas  (CPU: 70%)              │  │
│  │  ai-svc:     2-8  replicas  (CPU: 50%, Mem: 80%)   │  │
│  │  notif-svc:  2-6  replicas  (CPU: 70%)              │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

---

## 9. Scaling Strategy

### Horizontal Scaling

| Service            | Scaling Trigger     | Min | Max |
|--------------------|---------------------|-----|-----|
| auth-service       | CPU > 70%           | 2   | 10  |
| order-service      | CPU > 70%           | 3   | 20  |
| restaurant-service | CPU > 60%           | 2   | 15  |
| delivery-service   | WebSocket connections| 2   | 10  |
| ai-service         | Queue depth > 100   | 2   | 8   |
| notification-service| Queue depth > 500  | 2   | 6   |

### Database Scaling

| Database   | Strategy                                      |
|------------|-----------------------------------------------|
| PostgreSQL | Primary + 2 Read Replicas per service         |
| Redis      | Redis Cluster (3 primary + 3 replica shards)  |
| Kafka      | 3 brokers, 6 partitions per topic, RF=3       |
| MongoDB    | Replica Set (1 primary + 2 secondary)         |
| Elasticsearch | 3-node cluster with 1 replica shard        |

---

## 10. Risk Analysis

| Risk                                     | Probability | Impact | Mitigation                               |
|------------------------------------------|-------------|--------|------------------------------------------|
| AI API rate limiting (OpenAI)            | HIGH        | HIGH   | Rate limiter, fallback recommendations   |
| Kafka consumer lag during peak           | MEDIUM      | HIGH   | Partition scaling, consumer group scaling|
| PostgreSQL connection exhaustion         | MEDIUM      | HIGH   | PgBouncer connection pooling             |
| Redis GEO data staleness                 | LOW         | MEDIUM | 10s TTL + heartbeat from driver app      |
| Payment gateway downtime (Stripe)        | LOW         | CRITICAL| Circuit breaker, retry with DLQ         |
| Driver location spoofing (fraud)         | MEDIUM      | HIGH   | ML-based anomaly detection on GPS data  |
| Memory leak in WebSocket service         | MEDIUM      | MEDIUM | Socket cleanup, memory alerts in Grafana |

---

*End of HLD v1.0.0*
