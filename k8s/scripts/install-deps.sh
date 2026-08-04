#!/bin/bash
set -e

echo "Installing SmartEats dependencies into smarteats-staging namespace..."

# Add Bitnami and Elastic Helm Repositories
helm repo add bitnami https://charts.bitnami.com/bitnami
helm repo add elastic https://helm.elastic.co
helm repo update

# Create namespace if it doesn't exist
kubectl create namespace smarteats-staging --dry-run=client -o yaml | kubectl apply -f -

# 1. Redis
echo "Installing Redis..."
helm upgrade --install smarteats-redis bitnami/redis \
  --namespace smarteats-staging \
  --set auth.enabled=false \
  --set master.resources.requests.cpu=50m \
  --set master.resources.requests.memory=64Mi \
  --set replica.replicaCount=0

# 2. Kafka
echo "Installing Kafka..."
helm upgrade --install smarteats-kafka bitnami/kafka \
  --namespace smarteats-staging \
  --set kraft.enabled=true \
  --set zookeeper.enabled=false \
  --set broker.resources.requests.cpu=100m \
  --set broker.resources.requests.memory=256Mi

# 3. MongoDB (For AI & Notifications)
echo "Installing MongoDB..."
helm upgrade --install mongodb bitnami/mongodb \
  --namespace smarteats-staging \
  --set auth.rootPassword=password \
  --set resources.requests.cpu=100m \
  --set resources.requests.memory=256Mi

# 4. Elasticsearch (For Restaurants)
echo "Installing Elasticsearch..."
helm upgrade --install elasticsearch elastic/elasticsearch \
  --namespace smarteats-staging \
  --set replicas=1 \
  --set minimumMasterNodes=1 \
  --set resources.requests.cpu=200m \
  --set resources.requests.memory=512Mi \
  --set resources.limits.memory=1Gi

# 5. PostgreSQL (5 separate instances to match docker-compose architecture)
DB_SERVICES=("auth" "users" "restaurants" "orders" "delivery")

for SVC in "${DB_SERVICES[@]}"; do
  echo "Installing PostgreSQL for $SVC..."
  helm upgrade --install postgres-$SVC bitnami/postgresql \
    --namespace smarteats-staging \
    --set global.postgresql.auth.postgresPassword=password \
    --set global.postgresql.auth.database=smarteats_$SVC \
    --set primary.resources.requests.cpu=50m \
    --set primary.resources.requests.memory=128Mi
done

echo "✅ All dependencies installed successfully!"
