# Kafka Event Catalog

SmartEats uses an event-driven architecture powered by Apache Kafka.

| Topic | Publisher | Consumer(s) | Description |
|-------|-----------|-------------|-------------|
| `user.created` | Auth Service | User, Notification | Triggers user profile creation and welcome email. |
| `restaurant.created` | Restaurant Service | AI Service | Syncs restaurant data for AI context. |
| `order.created` | Order Service | AI, Delivery | Triggers fraud check and begins delivery matching. |
| `order.status_updated`| Order Service | Delivery, Notification | Broad order state changes. |
| `payment.completed` | Order Service | Notification | Triggers order confirmation receipt. |
| `fraud.detected` | AI Service | Order, Notification | Alerts admins of high fraud score and blocks order. |
| `driver.assigned` | Delivery Service | Order, Notification | Updates order with driver info and notifies user. |
| `order.picked_up` | Delivery Service | Order, Notification | Marks order as in-transit. |
| `order.delivered` | Delivery Service | Order, Notification | Finalizes order state. |
| `delivery.location_updated`| Delivery Service| Client (via WS) | Real-time driver coordinates (high throughput). |

## Event Structure
All events follow a consistent JSON payload structure.
```json
{
  "eventId": "uuid-v4",
  "timestamp": "2023-10-01T12:00:00Z",
  "type": "order.created",
  "data": {
    // Event specific payload
  }
}
```
