# Deployment Guide
# SmartEats – AI-Powered Distributed Food Delivery Platform

**Version**: 1.0.0  
**Date**: 2026-07-21

---

## Table of Contents

1. [Local Development](#1-local-development)
2. [Docker Compose (Full Stack)](#2-docker-compose-full-stack)
3. [Kubernetes Deployment](#3-kubernetes-deployment)
4. [CI/CD Pipeline](#4-cicd-pipeline)
5. [Environment Configuration](#5-environment-configuration)
6. [Secrets Management](#6-secrets-management)
7. [Database Migrations](#7-database-migrations)
8. [Rollback Procedures](#8-rollback-procedures)

---

## 1. Local Development

### Prerequisites

```bash
node --version    # >= 20.0.0
pnpm --version    # >= 8.0.0
docker --version  # >= 24.0.0
```

### Setup Steps

```bash
# 1. Clone repository
git clone https://github.com/your-username/smarteats.git
cd smarteats

# 2. Install all dependencies
pnpm install

# 3. Configure environment
cp .env.example .env
# Edit .env with your API keys and local settings

# 4. Start infrastructure (Postgres, Redis, Kafka, MongoDB, Elasticsearch)
docker-compose -f docker-compose.infra.yml up -d

# 5. Wait for services to be healthy
docker-compose -f docker-compose.infra.yml ps

# 6. Run database migrations for all services
pnpm run migrate

# 7. Seed development data
pnpm run seed

# 8. Start all services in dev mode (hot reload)
pnpm run dev

# Or start individual service:
pnpm --filter @smarteats/auth-service dev
```

### Service Health Checks

```bash
curl http://localhost:3001/api/health  # Auth Service
curl http://localhost:3002/api/health  # User Service
curl http://localhost:3003/api/health  # Restaurant Service
curl http://localhost:3004/api/health  # Order Service
curl http://localhost:3005/api/health  # Delivery Service
curl http://localhost:3006/api/health  # AI Service
curl http://localhost:3007/api/health  # Notification Service
```

---

## 2. Docker Compose (Full Stack)

```bash
# Build all service images
docker-compose build

# Start everything
docker-compose up -d

# View logs
docker-compose logs -f auth-service

# Scale a service
docker-compose up -d --scale order-service=3

# Stop everything
docker-compose down
```

---

## 3. Kubernetes Deployment

### Prerequisites

```bash
kubectl version    # >= 1.28
helm version       # >= 3.x
aws-cli version   # >= 2.x (for EKS)
```

### 3.1 EKS Cluster Setup

```bash
# Create EKS cluster (via Terraform)
cd infrastructure/terraform
terraform init
terraform plan -var-file=environments/staging.tfvars
terraform apply -var-file=environments/staging.tfvars

# Update kubeconfig
aws eks update-kubeconfig --name smarteats-staging --region ap-south-1
```

### 3.2 Install Prerequisites

```bash
# Install cert-manager (TLS certificates)
kubectl apply -f https://github.com/cert-manager/cert-manager/releases/download/v1.14.0/cert-manager.yaml

# Install NGINX Ingress Controller
helm upgrade --install ingress-nginx ingress-nginx/ingress-nginx \
  --namespace ingress-nginx --create-namespace

# Install Prometheus stack (Grafana + Prometheus)
helm upgrade --install kube-prometheus-stack prometheus-community/kube-prometheus-stack \
  --namespace monitoring --create-namespace \
  --values k8s/helm/monitoring/values.yaml
```

### 3.3 Deploy SmartEats

```bash
# Create namespace
kubectl create namespace smarteats-staging

# Create secrets (use sealed-secrets or AWS Secrets Manager)
kubectl create secret generic smarteats-secrets \
  --namespace smarteats-staging \
  --from-env-file=.env.staging

# Deploy with Helm
helm upgrade --install smarteats ./k8s/helm/smarteats \
  --namespace smarteats-staging \
  --values ./k8s/helm/smarteats/values-staging.yaml \
  --wait

# Verify deployment
kubectl get pods -n smarteats-staging
kubectl get services -n smarteats-staging
kubectl get ingress -n smarteats-staging
```

### 3.4 Production Deployment (Canary)

```bash
# Phase 1: Deploy canary (20% traffic)
helm upgrade smarteats ./k8s/helm/smarteats \
  --namespace smarteats-prod \
  --values ./k8s/helm/smarteats/values-production.yaml \
  --set global.image.tag=v1.2.0 \
  --set global.canary.enabled=true \
  --set global.canary.weight=20

# Monitor for 30 minutes, watch error rates in Grafana

# Phase 2: Promote to full rollout
helm upgrade smarteats ./k8s/helm/smarteats \
  --namespace smarteats-prod \
  --set global.canary.enabled=false
```

### 3.5 Rollback

```bash
# Rollback to previous Helm release
helm rollback smarteats --namespace smarteats-prod

# Or rollback specific revision
helm history smarteats -n smarteats-prod
helm rollback smarteats 3 -n smarteats-prod
```

---

## 4. CI/CD Pipeline

The pipeline consists of two GitHub Actions workflows:

### CI (`ci.yml`) — Runs on every PR

1. **Lint** — ESLint + TypeScript type checking
2. **Unit Tests** — Jest for each service (parallel matrix)
3. **Integration Tests** — Supertest with real PostgreSQL and Redis
4. **Build Docker Images** — Multi-stage builds, pushed to Docker Hub
5. **Security Scan** — Trivy vulnerability scanning

### CD (`cd.yml`) — Runs on merge to main

1. **Deploy to Staging** — Helm upgrade to EKS staging cluster
2. **Smoke Tests** — Basic health check
3. **Deploy to Production** — Canary deployment (20% → 100%)
4. **Slack Notification** — Success/failure alert

---

## 5. Environment Configuration

### Staging

```bash
# Located at k8s/helm/smarteats/values-staging.yaml
global:
  domain: staging.smarteats.app
  image:
    registry: docker.io
    repository: smarteats
  replicas: 1
  resources:
    requests:
      cpu: 100m
      memory: 256Mi
```

### Production

```bash
# Located at k8s/helm/smarteats/values-production.yaml
global:
  domain: smarteats.app
  image:
    registry: docker.io
    repository: smarteats
  replicas: 3
  resources:
    requests:
      cpu: 500m
      memory: 512Mi
    limits:
      cpu: 2000m
      memory: 2Gi
```

---

## 6. Secrets Management

**Development**: `.env` file (never commit)  
**Staging**: Kubernetes Secrets (base64 encoded)  
**Production**: AWS Secrets Manager + External Secrets Operator

```bash
# Install External Secrets Operator
helm upgrade --install external-secrets \
  external-secrets/external-secrets \
  --namespace external-secrets --create-namespace

# Apply ExternalSecret resource (pulls from AWS Secrets Manager)
kubectl apply -f k8s/base/external-secrets.yaml
```

---

## 7. Database Migrations

All migrations are run automatically via `migrationsRun: true` in TypeORM config.

**To create a new migration**:
```bash
pnpm --filter @smarteats/auth-service migrate:generate -- -n AddPhoneToUsers
```

**To revert last migration**:
```bash
pnpm --filter @smarteats/auth-service migrate:revert
```

---

## 8. Rollback Procedures

### Application Rollback

```bash
# Kubernetes (immediate)
helm rollback smarteats -n smarteats-prod

# Or kubectl rollout
kubectl rollout undo deployment/auth-service -n smarteats-prod
```

### Database Rollback

```bash
# Revert last migration
pnpm --filter @smarteats/auth-service migrate:revert

# ⚠️ CAUTION: Data migrations cannot be automatically reverted
# Always backup before running destructive migrations
```

### Emergency Procedures

```bash
# Scale down a broken service
kubectl scale deployment order-service --replicas=0 -n smarteats-prod

# Force restart a service
kubectl rollout restart deployment/ai-service -n smarteats-prod

# Check logs
kubectl logs -f deployment/auth-service -n smarteats-prod --tail=100
```

---

*End of DEPLOYMENT.md v1.0.0*
