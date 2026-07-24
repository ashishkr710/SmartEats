# 🍔 SmartEats – AI-Powered Distributed Food Delivery Platform

> **Production-grade distributed food delivery platform demonstrating backend engineering, microservices, cloud-native development, and system design.**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue?logo=typescript)](https://www.typescriptlang.org/)
[![NestJS](https://img.shields.io/badge/NestJS-10.x-red?logo=nestjs)](https://nestjs.com/)
[![React](https://img.shields.io/badge/React-18.x-61DAFB?logo=react)](https://reactjs.org/)
[![Docker](https://img.shields.io/badge/Docker-Containerized-2496ED?logo=docker)](https://www.docker.com/)
[![Kubernetes](https://img.shields.io/badge/Kubernetes-Production-326CE5?logo=kubernetes)](https://kubernetes.io/)
[![Kafka](https://img.shields.io/badge/Apache%20Kafka-Event%20Driven-231F20?logo=apachekafka)](https://kafka.apache.org/)
[![Redis](https://img.shields.io/badge/Redis-Caching%20%26%20GEO-DC382D?logo=redis)](https://redis.io/)
[![OpenAI](https://img.shields.io/badge/OpenAI-AI%20Powered-412991?logo=openai)](https://openai.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green)](LICENSE)

---

## 🎯 Project Vision

SmartEats is not a CRUD application. It is a **production-grade, cloud-native, AI-enhanced food delivery platform** built to demonstrate:

- Advanced **microservices architecture** with clear domain boundaries
- **Event-driven communication** via Apache Kafka
- **AI/ML integration** for smart recommendations, natural language ordering, and fraud detection
- **Real-time tracking** with WebSockets and Redis GEO
- **Observability** with OpenTelemetry, Prometheus, Grafana, and Jaeger
- **Kubernetes-native** deployment with Helm charts and autoscaling
- **Clean Architecture**, **SOLID principles**, and **Domain-Driven Design**

This project is designed to impress **recruiters**, **engineering managers**, and **system design interviewers** at top-tier tech companies.

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        API Gateway (Kong)                        │
│                    Rate Limiting │ Auth │ Routing                │
└───────────────────────────┬─────────────────────────────────────┘
                            │
          ┌─────────────────┼─────────────────┐
          │                 │                 │
    ┌─────▼──────┐   ┌──────▼─────┐   ┌──────▼──────┐
    │Auth Service│   │User Service│   │ Restaurant   │
    │   (NestJS) │   │  (NestJS)  │   │   Service   │
    └─────┬──────┘   └──────┬─────┘   └──────┬──────┘
          │                 │                 │
    ┌─────▼──────┐   ┌──────▼─────┐   ┌──────▼──────┐
    │Order Service│  │ Delivery   │   │ AI Service  │
    │  (NestJS)  │   │  Service   │   │  (NestJS)   │
    └─────┬──────┘   └──────┬─────┘   └──────┬──────┘
          │                 │                 │
          └─────────────────▼─────────────────┘
                     Apache Kafka
                  (Event Bus / Backbone)
                            │
          ┌─────────────────┼─────────────────┐
          │                 │                 │
    ┌─────▼──────┐   ┌──────▼─────┐   ┌──────▼──────┐
    │Notification│   │ Analytics  │   │  Monitoring  │
    │  Service   │   │  Service   │   │  (Grafana)   │
    └────────────┘   └────────────┘   └─────────────┘
```

---

## 📁 Repository Structure

```
smarteats/
├── 📁 docs/                    # Comprehensive documentation
│   ├── SRS.md                  # Software Requirements Specification
│   ├── HLD.md                  # High-Level Design
│   ├── LLD.md                  # Low-Level Design
│   ├── ARCHITECTURE.md         # Architecture decisions
│   ├── API.md                  # API reference
│   ├── DATABASE.md             # Database schemas
│   ├── EVENTS.md               # Kafka event catalog
│   ├── DEPLOYMENT.md           # Deployment guide
│   ├── MONITORING.md           # Observability guide
│   ├── PERFORMANCE.md          # Performance benchmarks
│   ├── ADR/                    # Architecture Decision Records
│   ├── SEQUENCE_DIAGRAMS/      # Mermaid sequence diagrams
│   └── ER_DIAGRAMS/            # Entity-Relationship diagrams
│
├── 📁 services/                # Backend microservices (NestJS)
│   ├── auth-service/           # Authentication & Authorization
│   ├── user-service/           # User profiles & management
│   ├── restaurant-service/     # Restaurant & menu management
│   ├── order-service/          # Order lifecycle management
│   ├── delivery-service/       # Driver tracking & dispatch
│   ├── ai-service/             # AI features
│   ├── notification-service/   # Email, SMS, Push notifications
│   └── analytics-service/      # Business intelligence
│
├── 📁 packages/                # Shared internal packages
│   ├── common/                 # Shared utilities, decorators, pipes
│   ├── database/               # Database connections & base entities
│   ├── kafka/                  # Kafka producers/consumers abstraction
│   ├── redis/                  # Redis client & cache utilities
│   ├── logger/                 # Structured logging (Pino)
│   ├── auth/                   # JWT utilities & auth guards
│   └── types/                  # Shared TypeScript types & DTOs
│
├── 📁 frontend/                # React applications
│   ├── customer-app/           # Customer-facing PWA
│   ├── restaurant-dashboard/   # Restaurant owner portal
│   └── admin-panel/            # Admin management interface
│
├── 📁 infrastructure/          # Infrastructure as Code
│   ├── terraform/              # Terraform modules (AWS/GCP)
│   └── docker/                 # Docker configurations
│
├── 📁 k8s/                     # Kubernetes manifests & Helm charts
│   ├── base/                   # Base Kustomize configs
│   ├── overlays/               # Environment-specific overlays
│   └── helm/                   # Helm chart templates
│
├── 📁 monitoring/              # Observability stack configs
│   ├── prometheus/             # Prometheus rules & configs
│   ├── grafana/                # Grafana dashboards
│   ├── jaeger/                 # Distributed tracing config
│   └── alerts/                 # Alertmanager rules
│
├── 📁 scripts/                 # Development & CI scripts
│
├── 📁 .github/                 # GitHub Actions CI/CD
│   └── workflows/
│
├── docker-compose.yml          # Full local development stack
├── docker-compose.infra.yml    # Infrastructure only
├── turbo.json                  # TurboRepo pipeline config
├── pnpm-workspace.yaml         # pnpm workspace configuration
├── package.json                # Root package.json
├── tsconfig.base.json          # Base TypeScript configuration
├── .eslintrc.js                # ESLint configuration
├── .prettierrc                 # Prettier configuration
└── .env.example                # Environment variables template
```

---

## 🚀 Quick Start

### Prerequisites

| Tool           | Version   | Purpose                     |
|----------------|-----------|-----------------------------|
| Node.js        | >= 20 LTS | JavaScript runtime           |
| pnpm           | >= 8.x    | Package manager (workspaces) |
| Docker         | >= 24.x   | Container runtime            |
| Docker Compose | >= 2.x    | Local orchestration          |
| kubectl        | >= 1.28   | Kubernetes CLI               |
| Helm           | >= 3.x    | Kubernetes package manager   |

### 1. Clone & Install

```bash
git clone https://github.com/your-username/smarteats.git
cd smarteats
pnpm install
```

### 2. Configure Environment

```bash
cp .env.example .env
# Edit .env with your credentials
```

### 3. Start Infrastructure

```bash
docker-compose -f docker-compose.infra.yml up -d
```

### 4. Run Migrations & Seed

```bash
pnpm run migrate
pnpm run seed
```

### 5. Start All Services

```bash
pnpm run dev
```

### 6. Service URLs

| Service              | URL                    |
|----------------------|------------------------|
| API Gateway          | http://localhost:3000  |
| Auth Service         | http://localhost:3001  |
| User Service         | http://localhost:3002  |
| Restaurant Service   | http://localhost:3003  |
| Order Service        | http://localhost:3004  |
| Delivery Service     | http://localhost:3005  |
| AI Service           | http://localhost:3006  |
| Notification Service | http://localhost:3007  |
| Customer Frontend    | http://localhost:4000  |
| Restaurant Dashboard | http://localhost:4001  |
| Admin Panel          | http://localhost:4002  |
| Grafana              | http://localhost:3100  |
| Jaeger UI            | http://localhost:16686 |
| Kafka UI             | http://localhost:8080  |

---

## 🤖 AI Features

| Feature                       | Description                                      | Difficulty |
|-------------------------------|--------------------------------------------------|------------|
| Natural Language Ordering      | "Order a spicy paneer pizza under ₹500"         | ⭐⭐⭐⭐ |
| Meal Recommendations           | Personalized based on history & preferences      | ⭐⭐⭐ |
| Smart Cart Suggestions         | AI-powered upsell and complement suggestions     | ⭐⭐⭐ |
| ETA Prediction                 | ML-based delivery time estimation                | ⭐⭐⭐⭐ |
| Driver Assignment Ranking      | Optimal driver-order matching                    | ⭐⭐⭐⭐⭐ |
| Restaurant Analytics AI        | Insights and anomaly detection                   | ⭐⭐⭐⭐ |
| Fraud Detection                | Real-time order fraud scoring                    | ⭐⭐⭐⭐⭐ |
| AI Customer Support            | Context-aware chatbot with conversation memory   | ⭐⭐ |

---

## 🧩 Microservices

| Service              | Tech Stack             | Database    | Port |
|----------------------|------------------------|-------------|------|
| Auth Service         | NestJS + Passport      | PostgreSQL  | 3001 |
| User Service         | NestJS                 | PostgreSQL  | 3002 |
| Restaurant Service   | NestJS + Elasticsearch | PostgreSQL  | 3003 |
| Order Service        | NestJS + Saga Pattern  | PostgreSQL  | 3004 |
| Delivery Service     | NestJS + WebSockets    | PostgreSQL  | 3005 |
| AI Service           | NestJS + OpenAI        | MongoDB     | 3006 |
| Notification Service | NestJS + Bull Queue    | MongoDB     | 3007 |
| Analytics Service    | NestJS + ClickHouse    | ClickHouse  | 3008 |

---

## 📊 Development Roadmap

| Phase | Description               | Status         |
|-------|---------------------------|----------------|
| 0     | Project Planning & Docs   | ✅ Complete    |
| 1     | Repository Setup          | ✅ Complete    |
| 2     | Auth Service              | ✅ Complete    |
| 3     | User Service              | ✅ Complete    |
| 4     | Restaurant Service        | ✅ Complete    |
| 5     | Order Service             | ✅ Complete    |
| 6     | Delivery Service          | ✅ Complete    |
| 7     | AI Service                | ✅ Complete    |
| 8     | Notification Service      | ✅ Complete    |
| 9     | Monitoring Stack          | ✅ Complete    |
| 10    | Kubernetes Deployment     | ✅ Complete    |
| 11    | Performance Testing       | ✅ Complete    |
| 12    | CI/CD Updates             | ✅ Complete    |
| 13    | Documentation Finalization| ✅ Complete    |
| 14    | Final Polish              | ✅ Complete    |

---

## 🧪 Testing Strategy

```
Unit Tests      → Jest (per service)
Integration     → Supertest + TestContainers
E2E Tests       → Playwright (frontend)
Load Testing    → k6
Contract Tests  → Pact (consumer-driven)
```

---

## 📖 Documentation

| Document                    | Description                    |
|-----------------------------|--------------------------------|
| [SRS](docs/SRS.md)          | Software Requirements Spec     |
| [HLD](docs/HLD.md)          | High-Level Design              |
| [LLD](docs/LLD.md)          | Low-Level Design               |
| [Architecture](docs/ARCHITECTURE.md) | Architecture Guide    |
| [API Reference](docs/API.md)| Complete API Documentation     |
| [Database Schema](docs/DATABASE.md) | Database Design       |
| [Event Catalog](docs/EVENTS.md) | Kafka Events              |
| [Deployment Guide](docs/DEPLOYMENT.md) | How to Deploy       |
| [Monitoring](docs/MONITORING.md) | Observability Guide      |
| [Client Integration](docs/FRONTEND_HANDOFF.md) | Frontend/Mobile Handoff Guide |
| [Web Requirements](docs/REQUIREMENTS_WEB.md) | Web App Requirements |
| [Mobile Requirements](docs/REQUIREMENTS_MOBILE.md) | Mobile App Requirements |
| [ADRs](docs/ADR/)           | Architecture Decision Records  |

---

## 📜 License

MIT License — see [LICENSE](LICENSE) file.
