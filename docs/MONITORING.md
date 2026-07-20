# Monitoring & Observability Guide
# SmartEats – AI-Powered Distributed Food Delivery Platform

**Version**: 1.0.0  
**Date**: 2026-07-21

---

## Overview

SmartEats implements the **three pillars of observability**:

```
Metrics  → Prometheus + Grafana
Tracing  → OpenTelemetry + Jaeger
Logs     → Pino (JSON) + ELK Stack
```

Every service exposes:
- `/health` — liveness probe
- `/health/ready` — readiness probe
- `/metrics` — Prometheus format

---

## 1. Metrics (Prometheus + Grafana)

### Prometheus Configuration

Located at `monitoring/prometheus/prometheus.yml`:

```yaml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

scrape_configs:
  - job_name: 'auth-service'
    static_configs:
      - targets: ['auth-service:3001']
    metrics_path: /metrics

  - job_name: 'order-service'
    static_configs:
      - targets: ['order-service:3004']

  - job_name: 'kafka'
    static_configs:
      - targets: ['kafka-exporter:9308']
```

### Key Metrics per Service

#### HTTP Metrics (all services)
```
http_requests_total{method, path, status}    # Request count
http_request_duration_seconds{quantile}      # Latency histogram
http_request_in_flight                       # Active requests
```

#### Business Metrics
```
# Order Service
orders_placed_total{restaurant_id, status}
order_value_rupees_histogram{bucket}
cart_abandonment_rate

# Delivery Service
driver_dispatch_duration_seconds
delivery_completion_rate
active_drivers_count{city}
driver_eta_accuracy_percent

# AI Service
ai_requests_total{feature, model}
ai_request_duration_seconds{feature}
ai_tokens_used_total{model}
fraud_detections_total{severity}

# Kafka
kafka_consumer_lag{topic, partition, consumer_group}
kafka_message_rate{topic}
kafka_dlq_depth{topic}
```

### Grafana Dashboards

Pre-built dashboards (imported automatically):

| Dashboard                    | ID   | Description                         |
|------------------------------|------|-------------------------------------|
| SmartEats Overview           | 1001 | Platform-wide KPIs                  |
| Order Service                | 1002 | Order lifecycle metrics             |
| Delivery Service             | 1003 | Driver dispatch and delivery        |
| AI Service                   | 1004 | AI request rates and costs          |
| Infrastructure               | 1005 | CPU, Memory, Disk per service       |
| Kafka Overview               | 1006 | Consumer lag, throughput            |
| PostgreSQL                   | 9628 | DB performance metrics              |
| Redis                        | 763  | Cache hit rate, memory usage        |

Access Grafana: http://localhost:3100 (admin/admin)

---

## 2. Distributed Tracing (OpenTelemetry + Jaeger)

### Auto-instrumentation

Each NestJS service includes OpenTelemetry auto-instrumentation:

```typescript
// tracing.ts (loaded before main.ts)
import { NodeSDK } from '@opentelemetry/sdk-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';

const sdk = new NodeSDK({
  traceExporter: new OTLPTraceExporter({
    url: process.env.OTEL_EXPORTER_OTLP_ENDPOINT + '/v1/traces',
  }),
  instrumentations: [getNodeAutoInstrumentations()],
});

sdk.start();
```

### What Gets Traced

- **HTTP requests** (incoming and outgoing)
- **Database queries** (TypeORM → PostgreSQL)
- **Redis operations** (ioredis)
- **Kafka** produce and consume
- **OpenAI API calls**

### Accessing Jaeger

- URL: http://localhost:16686
- Search by: `service.name = auth-service`
- Filter by: `http.status_code = 500` to find errors
- Look for: traces with high latency

### Custom Spans

```typescript
import { trace } from '@opentelemetry/api';

const tracer = trace.getTracer('order-service');

const span = tracer.startSpan('place_order');
span.setAttribute('order.restaurant_id', restaurantId);
span.setAttribute('order.total', total);
// ... business logic
span.end();
```

---

## 3. Structured Logging (Pino + ELK)

### Log Format

All logs are JSON structured (no human-readable plain text in production):

```json
{
  "level": "info",
  "time": "2026-01-01T12:00:00.000Z",
  "service": "auth-service",
  "version": "1.0.0",
  "environment": "production",
  "correlationId": "uuid-here",
  "userId": "user-uuid",
  "msg": "User logged in successfully",
  "email": "john@example.com",
  "durationMs": 45
}
```

### Log Levels

| Level | When to Use                          |
|-------|--------------------------------------|
| error | Exceptions, failures (always alert)  |
| warn  | Degraded state, retries, DLQ messages|
| info  | Business events (login, order, etc.) |
| debug | Detailed debug info (dev only)       |
| trace | Very verbose (never in production)   |

### Log Aggregation

```
Services → Pino (stdout JSON) → Filebeat → Elasticsearch → Kibana
```

Kibana index pattern: `smarteats-logs-*`

---

## 4. Alerting Rules

Located at `monitoring/alerts/smarteats.yml`:

```yaml
groups:
  - name: smarteats-critical
    rules:
      - alert: ServiceDown
        expr: up{job=~".*-service"} == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Service {{ $labels.job }} is down"

      - alert: HighErrorRate
        expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.05
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "Error rate > 5% on {{ $labels.job }}"

      - alert: HighLatency
        expr: histogram_quantile(0.95, http_request_duration_seconds_bucket) > 0.5
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "p95 latency > 500ms on {{ $labels.job }}"

      - alert: KafkaDLQDepth
        expr: kafka_dlq_depth > 100
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "DLQ depth > 100 on topic {{ $labels.topic }}"

      - alert: HighFraudRate
        expr: rate(fraud_detections_total[10m]) > 0.1
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "Fraud detection rate > 10% — possible attack"

      - alert: DatabaseConnectionsExhausted
        expr: pg_stat_activity_count > 90
        for: 2m
        labels:
          severity: critical
        annotations:
          summary: "PostgreSQL connection pool near exhaustion"
```

---

## 5. Health Checks

Each service implements:

```typescript
// health.controller.ts
@Controller('health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private db: TypeOrmHealthIndicator,
    private redis: RedisHealthIndicator,
    private kafka: KafkaHealthIndicator,
  ) {}

  @Get()
  @HealthCheck()
  liveness() {
    return this.health.check([
      () => this.db.pingCheck('database'),
    ]);
  }

  @Get('ready')
  @HealthCheck()
  readiness() {
    return this.health.check([
      () => this.db.pingCheck('database'),
      () => this.redis.pingCheck('redis'),
      () => this.kafka.isHealthy('kafka'),
    ]);
  }
}
```

---

*End of MONITORING.md v1.0.0*
