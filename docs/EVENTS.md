# Kafka Event Catalog
# SmartEats – AI-Powered Distributed Food Delivery Platform

**Version**: 1.0.0  
**Date**: 2026-07-21

---

## Overview

SmartEats uses Apache Kafka as its primary asynchronous communication backbone. All inter-service events follow a **strict schema**, include a **correlation ID** for distributed tracing, and use **Avro serialization** via Schema Registry.

### Kafka Cluster Configuration

```
Brokers: 3 (minimum for production fault tolerance)
Replication Factor: 3
Min In-Sync Replicas: 2
Default Retention: 7 days
Compaction: Enabled for state topics
Schema Registry: Confluent Schema Registry
```

### Event Envelope Schema

Every event follows this envelope:

```typescript
interface KafkaEvent<T> {
  eventId: string;          // UUID - unique event identifier
  eventType: string;        // e.g., "order.created"
  version: string;          // "1.0.0" - schema versioning
  correlationId: string;    // For distributed tracing
  causationId?: string;     // ID of event that caused this event
  timestamp: string;        // ISO 8601
  source: string;           // originating service name
  payload: T;               // event-specific payload
  metadata?: Record<string, unknown>;
}
```

---

## Topic Configuration

| Topic Name                     | Partitions | Retention | Purpose                           |
|--------------------------------|------------|-----------|-----------------------------------|
| `order.created`                | 12         | 7 days    | New order placed by customer      |
| `order.confirmed`              | 12         | 7 days    | Restaurant confirmed the order    |
| `order.cancelled`              | 6          | 7 days    | Order cancelled                   |
| `payment.completed`            | 12         | 30 days   | Payment successfully processed    |
| `payment.failed`               | 6          | 7 days    | Payment processing failed         |
| `payment.refunded`             | 6          | 30 days   | Refund issued                     |
| `restaurant.accepted`          | 12         | 7 days    | Restaurant accepted order         |
| `restaurant.rejected`          | 6          | 7 days    | Restaurant rejected order         |
| `driver.assigned`              | 12         | 7 days    | Driver assigned to order          |
| `driver.location.updated`      | 24         | 1 hour    | Real-time driver location         |
| `order.picked_up`              | 12         | 7 days    | Driver picked up from restaurant  |
| `order.delivered`              | 12         | 30 days   | Order delivered to customer       |
| `user.created`                 | 6          | 7 days    | New user registered               |
| `user.updated`                 | 6          | 7 days    | User profile updated              |
| `fraud.detected`               | 6          | 30 days   | AI fraud detection alert          |
| `notification.requested`       | 12         | 1 day     | Notification trigger event        |
| `analytics.event`              | 24         | 90 days   | Analytics tracking events         |
| `*.dlq`                        | 3          | 30 days   | Dead letter queue per topic       |

---

## Event Schemas

### 1. `order.created`

**Published by**: Order Service  
**Consumed by**: Restaurant Service, Notification Service, AI Service, Analytics Service

```typescript
interface OrderCreatedEvent {
  orderId: string;
  idempotencyKey: string;
  customerId: string;
  restaurantId: string;
  items: Array<{
    menuItemId: string;
    name: string;
    quantity: number;
    price: number;
  }>;
  pricing: {
    subtotal: number;
    deliveryFee: number;
    tax: number;
    discount: number;
    total: number;
    currency: string;  // "INR"
  };
  deliveryAddress: {
    line1: string;
    city: string;
    postalCode: string;
    latitude: number;
    longitude: number;
  };
  paymentMethod: string;
  couponCode?: string;
  notes?: string;
}
```

### 2. `payment.completed`

**Published by**: Order Service (after Stripe webhook)  
**Consumed by**: Restaurant Service, Notification Service, Analytics Service

```typescript
interface PaymentCompletedEvent {
  orderId: string;
  customerId: string;
  restaurantId: string;
  amount: number;
  currency: string;
  paymentIntentId: string;
  paymentMethod: string;
  completedAt: string;
}
```

### 3. `restaurant.accepted`

**Published by**: Restaurant Service  
**Consumed by**: Order Service, Delivery Service, Notification Service

```typescript
interface RestaurantAcceptedEvent {
  orderId: string;
  restaurantId: string;
  customerId: string;
  estimatedPrepTime: number;  // minutes
  acceptedAt: string;
  restaurantLocation: {
    latitude: number;
    longitude: number;
  };
  deliveryLocation: {
    latitude: number;
    longitude: number;
  };
}
```

### 4. `driver.assigned`

**Published by**: Delivery Service  
**Consumed by**: Order Service, Notification Service, Customer App (via WebSocket)

```typescript
interface DriverAssignedEvent {
  orderId: string;
  deliveryId: string;
  driverId: string;
  driver: {
    name: string;
    phone: string;
    vehicleType: string;
    vehicleNumber: string;
    avatarUrl?: string;
    rating: number;
  };
  estimatedPickupAt: string;
  estimatedDeliveryAt: string;
}
```

### 5. `order.delivered`

**Published by**: Delivery Service  
**Consumed by**: Order Service, Notification Service, Analytics Service, AI Service

```typescript
interface OrderDeliveredEvent {
  orderId: string;
  deliveryId: string;
  driverId: string;
  customerId: string;
  restaurantId: string;
  deliveredAt: string;
  actualDeliveryTime: number;   // minutes from placement
  distanceKm: number;
  driverEarnings: number;
}
```

### 6. `fraud.detected`

**Published by**: AI Service  
**Consumed by**: Order Service, Notification Service (admin alert), Analytics Service

```typescript
interface FraudDetectedEvent {
  orderId: string;
  customerId: string;
  fraudScore: number;         // 0.0 - 1.0
  fraudType: string;          // 'LOCATION_ANOMALY' | 'VELOCITY' | 'PAYMENT' | 'BEHAVIOR'
  reasons: string[];
  recommendedAction: 'ALLOW' | 'REVIEW' | 'BLOCK';
  detectedAt: string;
}
```

### 7. `driver.location.updated`

**Published by**: Delivery Service (WebSocket consumer)  
**Consumed by**: Delivery Service (broadcast), Analytics Service

```typescript
interface DriverLocationUpdatedEvent {
  driverId: string;
  orderId?: string;
  latitude: number;
  longitude: number;
  speedKmh?: number;
  heading?: number;
  accuracy?: number;
  timestamp: string;
}
```

### 8. `notification.requested`

**Published by**: All Services  
**Consumed by**: Notification Service

```typescript
interface NotificationRequestedEvent {
  recipientId: string;
  channels: Array<'EMAIL' | 'SMS' | 'PUSH'>;
  template: string;           // Template name
  data: Record<string, unknown>;  // Template variables
  priority: 'HIGH' | 'NORMAL' | 'LOW';
  scheduledAt?: string;       // For delayed notifications
}
```

---

## Consumer Groups

| Consumer Group                  | Topics Consumed                     | Service                 |
|---------------------------------|-------------------------------------|-------------------------|
| `restaurant-svc-order-group`    | order.created, payment.completed    | Restaurant Service      |
| `delivery-svc-group`            | restaurant.accepted                 | Delivery Service        |
| `notification-svc-group`        | notification.requested              | Notification Service    |
| `ai-svc-analytics-group`        | order.delivered, user.updated       | AI Service              |
| `ai-svc-fraud-group`            | order.created                       | AI Service              |
| `analytics-svc-group`           | analytics.event, order.*, payment.* | Analytics Service       |
| `order-svc-payment-group`       | payment.completed, payment.failed   | Order Service           |

---

## Dead Letter Queue Strategy

All consumers implement this retry strategy:

```
Attempt 1: Immediate
Attempt 2: 30 seconds delay
Attempt 3: 5 minutes delay
→ After 3 failures: Route to {topic}.dlq
```

DLQ messages include:
- Original event payload
- Failure reason
- Attempt count
- Last failure timestamp
- Stack trace (dev environments only)

The DLQ is monitored by an **alert rule** in Prometheus that triggers a PagerDuty notification when DLQ depth exceeds 100 messages.

---

## Outbox Pattern

The Order Service implements the **Transactional Outbox Pattern** to guarantee exactly-once delivery:

```sql
CREATE TABLE outbox_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic       VARCHAR(255) NOT NULL,
  partition_key VARCHAR(255),
  payload     JSONB NOT NULL,
  published   BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

A **CDC (Change Data Capture)** worker using Debezium reads from this table and publishes to Kafka, then marks events as published.

---

*End of EVENTS.md v1.0.0*
