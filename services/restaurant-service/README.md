# Restaurant Service
## SmartEats Restaurant Management Microservice

**Port**: 3003  
**Framework**: NestJS 10  
**Database**: PostgreSQL + PostGIS  
**Search**: Elasticsearch  
**Cache**: Redis  

---

## Overview

Manages restaurant listings, menus, categories, inventory, and reviews.

### Key Features

- Restaurant CRUD with geo-location (PostGIS)
- Full-text search with Elasticsearch (fuzzy, filters)
- Menu management (categories + items + images)
- Real-time inventory tracking per item
- Opening hours configuration per day
- Customer ratings and reviews (post-delivery only)
- Geospatial "nearby restaurants" query
- Redis caching (5-minute TTL)
- Kafka event publishing on key changes

---

## API Endpoints

| Method | Path                                      | Auth     | Role        | Description              |
|--------|-------------------------------------------|----------|-------------|--------------------------|
| GET    | /api/v1/restaurants                       | Optional | ANY         | Search restaurants       |
| GET    | /api/v1/restaurants/nearby                | Optional | ANY         | Nearby restaurants (GEO) |
| GET    | /api/v1/restaurants/:slug                 | Optional | ANY         | Get restaurant by slug   |
| POST   | /api/v1/restaurants                       | JWT      | OWNER       | Create restaurant        |
| PATCH  | /api/v1/restaurants/:id                   | JWT      | OWNER       | Update restaurant        |
| GET    | /api/v1/restaurants/:id/menu              | Optional | ANY         | Get full menu            |
| POST   | /api/v1/restaurants/:id/categories        | JWT      | OWNER       | Add menu category        |
| POST   | /api/v1/restaurants/:id/menu-items        | JWT      | OWNER       | Add menu item            |
| PATCH  | /api/v1/menu-items/:id                    | JWT      | OWNER       | Update menu item         |
| PATCH  | /api/v1/menu-items/:id/stock              | JWT      | OWNER       | Update item stock        |
| GET    | /api/v1/restaurants/:id/reviews           | Optional | ANY         | Get restaurant reviews   |
| POST   | /api/v1/restaurants/:id/reviews           | JWT      | CUSTOMER    | Add review (post-order)  |
| GET    | /api/v1/health                            | None     | -           | Health check             |

---

## Search Features

Restaurant search supports:
- `q` — full-text search (fuzzy matching)
- `lat`, `lng`, `radius` — geo search (km)
- `cuisine` — filter by cuisine type
- `isVeg`, `isVegan` — dietary filters
- `maxDeliveryFee` — delivery fee filter
- `minRating` — minimum rating filter
- `isOpen` — currently open restaurants only
- `sortBy` — relevance | distance | rating | delivery_time

---

## Architecture Decisions

- **Elasticsearch** for full-text search (not PostgreSQL LIKE queries)
- **PostGIS** for precise geo queries (restaurant coverage area)
- **Redis** caches restaurant + menu data (5-min TTL, invalidated on update)
- Restaurant data is **denormalized** in Elasticsearch for fast reads
