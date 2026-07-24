# Monitoring & Observability

SmartEats is fully instrumented using the Prometheus ecosystem.

## Components
- **Prometheus**: Scrapes `/api/v1/metrics` endpoints from all 7 NestJS services.
- **Grafana**: Visualizes metrics via pre-built dashboards (`smarteats-overview.json`).
- **Jaeger**: Distributed tracing (via OpenTelemetry) for tracking requests across microservices.

## Accessing Dashboards
When running locally via `docker-compose`:
- **Grafana**: http://localhost:3100 (admin/admin)
- **Prometheus**: http://localhost:9090
- **Jaeger UI**: http://localhost:16686

## Key Metrics Tracked
- **Request Rate**: `http_requests_total`
- **Latency**: `http_request_duration_seconds`
- **Error Rate**: Status code `5xx` tracking
- **Kafka Consumers**: Messages processed per topic
- **BullMQ**: Queue depth (`bull_queue_waiting`)
