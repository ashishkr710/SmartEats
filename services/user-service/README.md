# User Service
## SmartEats User Profile Microservice

**Port**: 3002  
**Framework**: NestJS 10  
**Database**: PostgreSQL  

---

## Overview

Manages all user profiles: customers, drivers, and restaurant owners.

### Features

- Customer profile CRUD (name, avatar, preferences)
- Multiple delivery addresses per customer
- AI taste profile (auto-built from order history)
- Favorite restaurants and dishes
- Notification preferences
- Driver profile (vehicle info, availability, ratings)
- Restaurant owner profile

---

## API Endpoints

| Method | Path                               | Auth     | Role       | Description                  |
|--------|------------------------------------|----------|------------|------------------------------|
| GET    | /api/v1/users/me                   | JWT      | ANY        | Get current user profile     |
| PATCH  | /api/v1/users/me                   | JWT      | ANY        | Update profile               |
| GET    | /api/v1/users/me/addresses         | JWT      | CUSTOMER   | List delivery addresses      |
| POST   | /api/v1/users/me/addresses         | JWT      | CUSTOMER   | Add delivery address         |
| PATCH  | /api/v1/users/me/addresses/:id     | JWT      | CUSTOMER   | Update address               |
| DELETE | /api/v1/users/me/addresses/:id     | JWT      | CUSTOMER   | Delete address               |
| GET    | /api/v1/users/me/favorites         | JWT      | CUSTOMER   | Get favorite restaurants     |
| POST   | /api/v1/users/me/favorites/:id     | JWT      | CUSTOMER   | Add restaurant to favorites  |
| GET    | /api/v1/users/me/ai-profile        | JWT      | CUSTOMER   | Get AI taste profile         |
| GET    | /api/v1/users/:id                  | JWT      | ADMIN      | Get any user by ID           |
| PATCH  | /api/v1/users/:id/status           | JWT      | ADMIN      | Activate/suspend user        |
| GET    | /api/v1/drivers/me/status          | JWT      | DRIVER     | Get driver availability      |
| PATCH  | /api/v1/drivers/me/status          | JWT      | DRIVER     | Update availability          |
| GET    | /api/v1/health                     | None     | -          | Health check                 |

---

## Kafka Events Consumed

| Topic           | Handler                                    |
|-----------------|--------------------------------------------|
| `user.created`  | Create profile record (from auth service)  |
| `order.delivered` | Update AI taste profile with order data  |

## Kafka Events Published

| Topic           | When                         |
|-----------------|------------------------------|
| `user.updated`  | On profile update            |

---

## Development Setup

```bash
# Start dependencies
docker-compose -f ../../docker-compose.infra.yml up -d postgres-users kafka

# Run migrations
pnpm migrate

# Start service
pnpm dev
```
