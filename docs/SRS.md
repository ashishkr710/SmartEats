# Software Requirements Specification (SRS)
# SmartEats – AI-Powered Distributed Food Delivery Platform

**Version**: 1.0.0  
**Date**: 2026-07-21  
**Status**: Approved

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Overall Description](#2-overall-description)
3. [Stakeholders](#3-stakeholders)
4. [Functional Requirements](#4-functional-requirements)
5. [Non-Functional Requirements](#5-non-functional-requirements)
6. [System Constraints](#6-system-constraints)
7. [External Interface Requirements](#7-external-interface-requirements)
8. [Use Cases](#8-use-cases)

---

## 1. Introduction

### 1.1 Purpose

This SRS defines the software requirements for **SmartEats**, an AI-powered distributed food delivery platform. The system enables customers to discover restaurants, place orders using natural language, track deliveries in real-time, and receive AI-driven recommendations — all at production scale.

### 1.2 Scope

SmartEats encompasses:
- Customer-facing mobile/web application
- Restaurant owner management portal
- Admin management interface
- 8 independent backend microservices
- AI layer for personalization, recommendations, and NLP ordering
- Real-time delivery tracking
- Payment processing integration
- Notification infrastructure (Email, SMS, Push)
- Observability and monitoring stack

### 1.3 Definitions

| Term          | Definition                                               |
|---------------|----------------------------------------------------------|
| Customer      | End user who browses restaurants and places orders        |
| Driver        | Delivery partner who fulfills orders                     |
| Restaurant    | Food vendor registered on the platform                   |
| Admin         | Platform operator with elevated permissions              |
| Order Saga    | Distributed transaction pattern for order lifecycle      |
| ETA           | Estimated Time of Arrival for delivery                   |
| RBAC          | Role-Based Access Control                               |
| JWT           | JSON Web Token used for authentication                   |
| DLQ           | Dead Letter Queue for failed Kafka messages              |

---

## 2. Overall Description

### 2.1 Product Perspective

SmartEats is a greenfield, cloud-native, distributed system designed from the ground up to handle millions of concurrent orders. It does NOT share infrastructure with any existing system.

### 2.2 Product Functions (High Level)

- **Authentication & Authorization** — Secure JWT-based auth with RBAC
- **User Management** — Profile, addresses, preferences, AI taste profile
- **Restaurant Discovery** — Geo-based search, filters, ratings
- **AI-Powered Ordering** — Natural language input to structured cart
- **Order Management** — Cart → Checkout → Placement → Lifecycle
- **Real-Time Delivery** — Driver dispatch, GPS tracking, ETA prediction
- **Payment Processing** — Stripe integration with refund support
- **Notifications** — Multi-channel (Email/SMS/Push) with templating
- **Analytics** — Real-time business intelligence for restaurants and admins
- **Fraud Detection** — AI-powered anomaly detection on order patterns

### 2.3 User Classes

| User Class     | Description                                              | Access Level |
|----------------|----------------------------------------------------------|--------------|
| Customer       | Places orders, tracks delivery, manages profile          | Limited      |
| Driver         | Accepts orders, updates location, marks delivery         | Driver-only  |
| Restaurant     | Manages menu, accepts/rejects orders, views analytics    | Restaurant   |
| Admin          | Full platform access, user management, system metrics    | Full         |
| AI Service     | Internal service, communicates via service token         | Internal     |

### 2.4 Operating Environment

- **Cloud**: AWS (primary) / GCP (secondary)
- **Container Orchestration**: Kubernetes (EKS)
- **OS**: Linux (Alpine-based Docker containers)
- **Databases**: PostgreSQL 16, MongoDB 7, Redis 7, Elasticsearch 8, ClickHouse 24

---

## 3. Stakeholders

| Stakeholder       | Concern                                         |
|-------------------|-------------------------------------------------|
| Customers         | Ordering experience, speed, recommendations      |
| Restaurant Owners | Order management, analytics, uptime              |
| Delivery Drivers  | Clear instructions, fair assignment, navigation  |
| Investors/Recruiters | Scalability, code quality, system design     |
| Platform Admins   | Operations, monitoring, incident response        |

---

## 4. Functional Requirements

### 4.1 Authentication Service (AUTH-SVC)

| ID        | Requirement                                               | Priority |
|-----------|-----------------------------------------------------------|----------|
| AUTH-001  | System shall support email/password registration          | HIGH     |
| AUTH-002  | System shall issue JWT access tokens (15min TTL)          | HIGH     |
| AUTH-003  | System shall issue refresh tokens (7d TTL) stored in Redis | HIGH    |
| AUTH-004  | System shall enforce RBAC with roles: CUSTOMER, DRIVER, RESTAURANT, ADMIN | HIGH |
| AUTH-005  | System shall support forgot/reset password via email OTP  | HIGH     |
| AUTH-006  | System shall rate-limit login attempts (5/min per IP)     | HIGH     |
| AUTH-007  | System shall support OAuth2 (Google, Apple) — Phase 2     | MEDIUM   |
| AUTH-008  | System shall blacklist tokens on logout                   | HIGH     |
| AUTH-009  | System shall log all authentication events                | HIGH     |

### 4.2 User Service (USER-SVC)

| ID        | Requirement                                               | Priority |
|-----------|-----------------------------------------------------------|----------|
| USER-001  | Customer can manage profile (name, phone, avatar)         | HIGH     |
| USER-002  | Customer can manage multiple delivery addresses           | HIGH     |
| USER-003  | Customer can save favorite restaurants and dishes         | MEDIUM   |
| USER-004  | Customer has an AI taste profile auto-built from history  | HIGH     |
| USER-005  | Driver can manage vehicle details and availability status | HIGH     |
| USER-006  | Restaurant owner can manage business profile              | HIGH     |
| USER-007  | Admin can view, suspend, or delete any user account       | HIGH     |
| USER-008  | System must emit UserUpdated events to Kafka              | HIGH     |

### 4.3 Restaurant Service (REST-SVC)

| ID        | Requirement                                               | Priority |
|-----------|-----------------------------------------------------------|----------|
| REST-001  | Restaurant can perform full CRUD on menu items            | HIGH     |
| REST-002  | Menu items are organized in categories                    | HIGH     |
| REST-003  | System supports real-time inventory tracking per item     | HIGH     |
| REST-004  | Restaurant has configurable opening hours per day         | HIGH     |
| REST-005  | Customers can search restaurants by name, cuisine, geo    | HIGH     |
| REST-006  | Search powered by Elasticsearch with fuzzy matching       | HIGH     |
| REST-007  | Menu items support images (S3-backed URLs)                | MEDIUM   |
| REST-008  | Customers can rate and review restaurants (post-delivery) | HIGH     |
| REST-009  | Restaurant data is cached in Redis (TTL: 5 min)           | HIGH     |
| REST-010  | Geo-based "nearby restaurants" query using PostGIS        | HIGH     |

### 4.4 Order Service (ORDER-SVC)

| ID        | Requirement                                               | Priority |
|-----------|-----------------------------------------------------------|----------|
| ORDER-001 | Customer can add/remove/update items in cart (Redis)      | HIGH     |
| ORDER-002 | Cart automatically expires after 30 minutes of inactivity | HIGH    |
| ORDER-003 | System validates inventory before order placement         | HIGH     |
| ORDER-004 | System supports discount codes and coupons                | MEDIUM   |
| ORDER-005 | Order placement is idempotent (idempotency key required)  | HIGH     |
| ORDER-006 | Order lifecycle: PENDING → CONFIRMED → PREPARING → READY → PICKED_UP → DELIVERED | HIGH |
| ORDER-007 | Order cancellation allowed before PREPARING state         | HIGH     |
| ORDER-008 | System publishes OrderCreated event to Kafka              | HIGH     |
| ORDER-009 | System implements Saga pattern for distributed transaction | HIGH     |
| ORDER-010 | Payment integration via Stripe with webhook verification  | HIGH     |
| ORDER-011 | System supports full and partial refunds                  | HIGH     |

### 4.5 Delivery Service (DELIVERY-SVC)

| ID        | Requirement                                               | Priority |
|-----------|-----------------------------------------------------------|----------|
| DEL-001   | System matches orders to nearest available driver         | HIGH     |
| DEL-002   | Driver search uses Redis GEO commands (GEORADIUS)         | HIGH     |
| DEL-003   | Driver location updated via WebSocket every 5 seconds     | HIGH     |
| DEL-004   | Customer receives real-time driver location updates        | HIGH     |
| DEL-005   | ETA prediction uses ML model (distance + traffic + history)| HIGH    |
| DEL-006   | Driver can accept or decline an order                     | HIGH     |
| DEL-007   | System re-dispatches if driver declines within 30s        | HIGH     |
| DEL-008   | Delivery history stored per driver per order              | HIGH     |

### 4.6 AI Service (AI-SVC)

| ID        | Requirement                                               | Priority |
|-----------|-----------------------------------------------------------|----------|
| AI-001    | Natural language food search ("spicy biryani under ₹300") | HIGH    |
| AI-002    | Personalized meal recommendations (collaborative filtering)| HIGH    |
| AI-003    | Smart cart suggestions (complement items)                 | HIGH     |
| AI-004    | AI-powered ETA refinement using historical patterns       | HIGH     |
| AI-005    | Fraud detection scoring on order placement                | HIGH     |
| AI-006    | Restaurant analytics chatbot for owners                   | MEDIUM   |
| AI-007    | Conversation memory using vector embeddings               | HIGH     |
| AI-008    | RAG-ready architecture for menu Q&A                       | HIGH     |
| AI-009    | Provider-agnostic design (OpenAI / Anthropic / Gemini)    | HIGH     |
| AI-010    | Streaming responses via SSE                               | MEDIUM   |

### 4.7 Notification Service (NOTIF-SVC)

| ID        | Requirement                                               | Priority |
|-----------|-----------------------------------------------------------|----------|
| NOTIF-001 | Send email notifications via SendGrid/SES                 | HIGH     |
| NOTIF-002 | Send SMS via Twilio                                       | HIGH     |
| NOTIF-003 | Send push notifications via FCM/APNs                     | HIGH     |
| NOTIF-004 | Consume Kafka events to trigger notifications             | HIGH     |
| NOTIF-005 | Support Handlebars templates for all notification types   | HIGH     |
| NOTIF-006 | Implement retry with exponential backoff (max 3)          | HIGH     |
| NOTIF-007 | Failed notifications route to Dead Letter Queue           | HIGH     |
| NOTIF-008 | Support scheduled/delayed notifications                   | MEDIUM   |

---

## 5. Non-Functional Requirements

### 5.1 Performance

| Metric                           | Target            |
|----------------------------------|-------------------|
| API Response Time (p95)          | < 200ms           |
| API Response Time (p99)          | < 500ms           |
| Order Placement Throughput       | 10,000 orders/min |
| WebSocket Connections            | 100,000 concurrent|
| Search Query Latency (p95)       | < 100ms           |
| AI Response Latency (p95)        | < 2s              |
| Cache Hit Rate                   | > 85%             |
| System Uptime SLA                | 99.9% (3 nines)   |

### 5.2 Scalability

- All services must be **horizontally scalable** (stateless design)
- Database connections via **connection pooling** (PgBouncer)
- **Read replicas** for high-traffic PostgreSQL queries
- **Redis Cluster** for cache and session storage
- **Kafka partition scaling** based on consumer lag metrics
- **HPA** (Horizontal Pod Autoscaler) configured for all K8s deployments

### 5.3 Security

- All API endpoints protected by JWT authentication
- Passwords hashed with **bcrypt** (cost factor: 12)
- **HTTPS** enforced everywhere (TLS 1.3)
- Input validation on all request bodies (class-validator)
- **SQL injection** prevention via TypeORM parameterized queries
- **CORS** configured per environment
- **Rate limiting** on all public endpoints
- **Secrets** managed via Kubernetes Secrets / AWS Secrets Manager
- **Audit logging** for all admin actions
- PII data encrypted at rest

### 5.4 Reliability

- **Circuit breaker** pattern on inter-service HTTP calls
- **Retry with exponential backoff** on Kafka consumers
- **Dead Letter Queue** for failed messages
- **Idempotency keys** on order placement
- **Database transactions** for multi-table writes
- **Saga pattern** for distributed transactions
- **Health checks** on all services (liveness + readiness probes)
- **Graceful shutdown** on SIGTERM

### 5.5 Maintainability

- TypeScript strict mode across all services
- ESLint + Prettier enforced via Husky pre-commit hooks
- Conventional Commits enforced
- Code coverage minimum: 80% (unit) + 60% (integration)
- All APIs documented via OpenAPI/Swagger
- Architecture Decision Records for all major decisions
- Comprehensive README per service

---

## 6. System Constraints

| Constraint          | Description                                              |
|---------------------|----------------------------------------------------------|
| Language            | TypeScript only — no JavaScript files                    |
| Framework           | NestJS for all backend services                          |
| Package Manager     | pnpm workspaces                                          |
| Build System        | TurboRepo for monorepo builds                            |
| Container Runtime   | Docker — all services must be containerized              |
| Orchestration       | Kubernetes — production deployment only                  |
| Commit Style        | Conventional Commits (enforced by commitlint)            |
| API Documentation   | Swagger/OpenAPI required for every service               |
| Test Coverage       | Minimum 80% unit test coverage                           |

---

## 7. External Interface Requirements

### 7.1 External APIs

| Service           | Provider        | Purpose                          |
|-------------------|-----------------|----------------------------------|
| Payment           | Stripe          | Order payments and refunds        |
| Email             | SendGrid / SES  | Transactional emails              |
| SMS               | Twilio          | OTP and delivery notifications    |
| Push Notifications| FCM / APNs      | Mobile push notifications         |
| AI/LLM            | OpenAI          | GPT-4o for AI features            |
| Maps              | Mapbox          | Route display and geocoding       |
| Object Storage    | AWS S3          | Images, receipts, exports         |

### 7.2 Internal APIs

All inter-service communication follows these rules:
- **Synchronous**: REST HTTP with versioned endpoints (`/api/v1/`)
- **Asynchronous**: Apache Kafka topics (see `docs/EVENTS.md`)
- **Real-time**: WebSocket (Socket.IO) for location and order updates
- **Internal Auth**: Service-to-service calls use internal service tokens

---

## 8. Use Cases

### UC-001: Customer Places an Order

**Actor**: Customer  
**Precondition**: Customer is authenticated  
**Main Flow**:
1. Customer searches for restaurants (by name, cuisine, or NL query)
2. Customer browses menu and adds items to cart
3. AI suggests complementary items (Smart Cart)
4. Customer applies coupon code (optional)
5. Customer selects delivery address and payment method
6. System validates inventory, calculates total, applies discounts
7. Customer confirms order (idempotency key generated)
8. System charges payment via Stripe
9. OrderCreated event published to Kafka
10. Restaurant receives notification to confirm
11. Customer receives order confirmation (Email + Push)
12. Driver assigned → Customer tracks real-time

**Alternate Flow (Payment Failure)**:
- A.1 Stripe returns payment failure
- A.2 System marks order as PAYMENT_FAILED
- A.3 Saga compensates: releases inventory reservation
- A.4 Customer notified of failure

### UC-002: Natural Language Food Search

**Actor**: Customer  
**Input**: "I want something spicy and vegetarian under ₹400 near me"  
**Main Flow**:
1. Customer types natural language query
2. AI Service parses query using OpenAI function calling
3. Extracted parameters: `{dietary: vegetarian, spice: high, max_price: 400, geo: current}`
4. AI queries Restaurant Service with structured filters
5. Results ranked by relevance + personalization score
6. Customer sees curated, personalized list

### UC-003: Driver Assignment

**Actor**: Order Service, Delivery Service  
**Trigger**: RestaurantAcceptedOrder Kafka event  
**Main Flow**:
1. Delivery Service consumes RestaurantAcceptedOrder event
2. Service queries Redis GEO for available drivers within 5km
3. Drivers ranked by: distance (40%) + rating (30%) + AI score (30%)
4. Top driver receives push notification with order details
5. If driver accepts within 30s → assigned; else next driver tried
6. DriverAssigned event published to Kafka
7. Customer and restaurant both notified

---

*End of SRS v1.0.0*
