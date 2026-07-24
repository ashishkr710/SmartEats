# SmartEats Deployment Guide

## Local Development (Docker Compose)
1. Ensure Docker Desktop is running.
2. Spin up the infrastructure (DBs, Redis, Kafka):
   ```bash
   docker-compose -f docker-compose.infra.yml up -d
   ```
3. Run the microservices:
   ```bash
   docker-compose up -d
   ```

## Kubernetes Deployment
SmartEats provides a comprehensive Helm chart for deploying to any Kubernetes cluster.

### Prerequisites
- Kubernetes cluster (Minikube, EKS, GKE, etc.)
- Helm v3 installed
- NGINX Ingress Controller installed in cluster

### Installation
1. Navigate to the `k8s/helm` directory:
   ```bash
   cd k8s/helm
   ```
2. Install the Helm chart:
   ```bash
   helm install smarteats ./smarteats --namespace smarteats --create-namespace
   ```
3. Update `values.yaml` to configure specific resources and autoscaling parameters for your cluster size.

## CI/CD
GitHub Actions are configured in `.github/workflows/ci.yml` to automatically lint, test, build, and push Docker images on push to `main`.
