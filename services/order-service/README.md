# Order Service
## SmartEats Order Lifecycle Microservice

**Port**: 3004  
**Framework**: NestJS 10  
**Database**: PostgreSQL  
**Pattern**: Saga (Choreography)  
**Payment**: Stripe  

---

## Overview

The most complex service — manages the entire order lifecycle from cart to delivery.

### Key Features

- Cart management (Redis, 30-min TTL)
- Coupon validation and application
- Idempotent order placement
- Stripe payment integration with webhook
- Full and partial refunds
- Saga pattern for distributed transaction management
- Transactional Outbox for guaranteed Kafka delivery
- Order status history tracking

---

## Order Lifecycle

```
PENDING → CONFIRMED → PREPARING → READY → DRIVER_ASSIGNED → PICKED_UP → DELIVERED
                                                                        → CANCELLED
                                                                        → REFUNDED
```

---

## API Endpoints

| Method | Path                              | Auth | Role     | Description              |
|--------|-----------------------------------|------|----------|--------------------------|
| GET    | /api/v1/cart                      | JWT  | CUSTOMER | Get current cart         |
| POST   | /api/v1/cart/items                | JWT  | CUSTOMER | Add item to cart         |
| PATCH  | /api/v1/cart/items/:id            | JWT  | CUSTOMER | Update item quantity     |
| DELETE | /api/v1/cart/items/:id            | JWT  | CUSTOMER | Remove item from cart    |
| DELETE | /api/v1/cart                      | JWT  | CUSTOMER | Clear cart               |
| POST   | /api/v1/cart/apply-coupon         | JWT  | CUSTOMER | Apply coupon code        |
| POST   | /api/v1/orders/checkout           | JWT  | CUSTOMER | Place order              |
| GET    | /api/v1/orders                    | JWT  | CUSTOMER | List customer orders     |
| GET    | /api/v1/orders/:id                | JWT  | ANY      | Get order details        |
| POST   | /api/v1/orders/:id/cancel         | JWT  | CUSTOMER | Cancel order             |
| GET    | /api/v1/restaurant/orders         | JWT  | OWNER    | Restaurant incoming orders|
| PATCH  | /api/v1/restaurant/orders/:id/status | JWT | OWNER | Accept/Reject order     |
| POST   | /api/v1/webhooks/stripe           | None | -        | Stripe webhook handler   |
| GET    | /api/v1/health                    | None | -        | Health check             |

---

## Saga Implementation

The order uses a **choreography-based saga**:

```
1. Order placed → publish order.created
2. AI fraud check → pass/fail
3. Payment charged → publish payment.completed
4. Restaurant notified → publish restaurant.accepted/rejected
5. Driver assigned → publish driver.assigned
6. Driver picks up → publish order.picked_up
7. Delivery done → publish order.delivered
```

**Compensation flows** (rollback on failure):
- Payment failed → Release cart reservation → Notify customer
- Restaurant rejected → Refund payment → Notify customer
- No driver found → Cancel order → Full refund

---

## Idempotency

All order placements require an `X-Idempotency-Key` header.  
Duplicate requests with the same key return the original response without re-processing.

## Outbox Pattern

Ensures Kafka events are published **atomically** with database writes:
1. Event written to `outbox_events` table in same transaction
2. Debezium CDC reads outbox table
3. Publishes to Kafka
4. Marks event as published
