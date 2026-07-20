# Delivery Service
## SmartEats Real-Time Delivery Microservice

**Port**: 3005  
**Framework**: NestJS 10  
**Database**: PostgreSQL + PostGIS  
**Real-time**: Socket.IO WebSockets  
**Geo**: Redis GEO commands  

---

## Overview

Manages driver dispatch, real-time location tracking, ETA prediction, and delivery lifecycle.

### Key Features

- AI-ranked driver matching (distance + rating + ML score)
- Redis GEO for sub-millisecond nearby driver search
- Real-time location updates via WebSocket (every 5 seconds)
- ETA prediction using ML model
- Driver status management (online/offline/busy)
- Delivery lifecycle (assigned → accepted → picked_up → delivered)
- Background worker for driver heartbeat monitoring

---

## API Endpoints

| Method | Path                              | Auth | Role     | Description                |
|--------|-----------------------------------|------|----------|----------------------------|
| GET    | /api/v1/deliveries/:id            | JWT  | ANY      | Get delivery status        |
| GET    | /api/v1/deliveries/:id/location   | JWT  | CUSTOMER | Get current driver location|
| GET    | /api/v1/driver/deliveries         | JWT  | DRIVER   | Driver's delivery history  |
| PATCH  | /api/v1/driver/status             | JWT  | DRIVER   | Update availability status |
| PATCH  | /api/v1/driver/deliveries/:id/status | JWT | DRIVER | Update delivery status    |
| GET    | /api/v1/health                    | None | -        | Health check               |

---

## WebSocket Events

### Client → Server
| Event               | Payload                     | Description                |
|---------------------|-----------------------------|----------------------------|
| `location.update`   | `{lat, lng, speed, heading}`| Driver sends location      |
| `order.picked_up`   | `{orderId}`                 | Driver confirms pickup     |
| `order.delivered`   | `{orderId, photo?}`         | Driver confirms delivery   |

### Server → Client
| Event               | Payload                     | Description                |
|---------------------|-----------------------------|----------------------------|
| `driver.location`   | `{lat, lng, eta}`           | Customer receives updates  |
| `order.status`      | `{status, message}`         | Status change notification |
| `dispatch.request`  | `{order, restaurant}`       | Driver receives new order  |

---

## Redis GEO Architecture

```
# Driver goes online
GEOADD drivers:geo:{city} {lng} {lat} {driverId}
HSET driver:status:{driverId} status ONLINE orderId null lastSeen {ts}
EXPIRE driver:status:{driverId} 60

# Find nearest drivers for order dispatch
GEORADIUS drivers:geo:{city} {orderLng} {orderLat} 5 km ASC COUNT 20 WITHCOORD WITHDIST
```

---

## Kafka Events Consumed

| Topic                  | Handler                          |
|------------------------|----------------------------------|
| `restaurant.accepted`  | Trigger driver dispatch          |

## Kafka Events Published

| Topic                  | When                             |
|------------------------|----------------------------------|
| `driver.assigned`      | After successful driver match    |
| `order.picked_up`      | Driver confirms pickup           |
| `order.delivered`      | Delivery completed               |
| `driver.location.updated` | Every location update (analytics)|
