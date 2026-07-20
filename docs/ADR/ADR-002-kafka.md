# ADR-002: Apache Kafka over RabbitMQ for Event Streaming

**Status**: ACCEPTED  
**Date**: 2026-07-21  
**Deciders**: Engineering Team  
**Tags**: messaging, kafka, event-driven

---

## Context

SmartEats requires asynchronous inter-service communication for order lifecycle events, driver location updates, notifications, and analytics. We need a messaging system that can handle high throughput, supports event replay, and scales with the platform.

## Decision

We will use **Apache Kafka** (KRaft mode, no ZooKeeper) as the primary event streaming platform.

## Alternatives Considered

### RabbitMQ
- **Pro**: Simple setup, good for task queues, message routing (exchanges/queues)
- **Con**: Messages deleted after consumption (no replay), limited throughput (~50k msg/s), no partition-based scaling, not designed for event sourcing

### AWS SQS + SNS
- **Pro**: Fully managed, no operational overhead
- **Con**: Vendor lock-in, no event replay (SQS), limited to 256KB messages, eventual consistency only

### Redis Pub/Sub
- **Pro**: Extremely fast, simple
- **Con**: No persistence (fire and forget), no consumer groups, no replay, no ordering guarantees

### Apache Kafka ✅ (Chosen)
- **Pro**: Event log (replay), consumer groups, partition-based parallelism, millions of messages/second, exactly-once semantics, Schema Registry support
- **Con**: Operational complexity, requires more resources, slight learning curve

## Consequences

**Positive**:
- New consumers (AI, Analytics) can be added without modifying producers
- Event replay enables historical analysis and debugging
- Consumer groups allow parallel processing by multiple instances
- Partition keys (by restaurant_id or customer_id) ensure ordering within a partition
- DLQ pattern implementable natively

**Negative**:
- More complex to operate than RabbitMQ
- Requires Schema Registry for Avro serialization in production
- KRaft mode requires Kafka 3.3+

## Topic Partitioning Strategy

```
order.created     → Partition by restaurant_id (ensures order per restaurant is sequential)
driver.location   → Partition by driver_id     (ensures location updates are ordered)
analytics.event   → Round-robin                (maximize throughput)
```
