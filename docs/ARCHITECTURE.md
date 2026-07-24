# SmartEats Architecture

SmartEats is a highly scalable, distributed microservices platform designed for food delivery.

## High-Level Architecture

```mermaid
graph TD
    Client[Mobile/Web Client] --> Ingress[Nginx Ingress Controller]
    
    Ingress --> Auth[Auth Service :3001]
    Ingress --> User[User Service :3002]
    Ingress --> Rest[Restaurant Service :3003]
    Ingress --> Order[Order Service :3004]
    Ingress --> Del[Delivery Service :3005]
    Ingress --> AI[AI Service :3006]
    Ingress --> Notif[Notification Service :3007]

    Auth --> Redis[(Redis)]
    Auth --> PG_Auth[(PostgreSQL)]
    
    User --> PG_User[(PostgreSQL)]
    
    Rest --> PG_Rest[(PostgreSQL)]
    Rest --> ES[(Elasticsearch)]
    
    Order --> PG_Order[(PostgreSQL)]
    Order --> Redis
    
    Del --> PG_Del[(PostgreSQL)]
    Del --> Redis
    
    AI --> Mongo_AI[(MongoDB)]
    
    Notif --> Mongo_Notif[(MongoDB)]
    Notif --> BullMQ[(BullMQ on Redis)]

    Auth --> Kafka{{Apache Kafka}}
    User --> Kafka
    Rest --> Kafka
    Order --> Kafka
    Del --> Kafka
    AI --> Kafka
    Notif --> Kafka
```

## Service Responsibilities
1. **Auth Service**: JWT issue, verification, password hashing.
2. **User Service**: User profile management, address books.
3. **Restaurant Service**: Menu management, geolocation search, reviews.
4. **Order Service**: Cart, checkout, payment processing (Stripe).
5. **Delivery Service**: Driver tracking, assignment, location updates.
6. **AI Service**: Natural language search, meal recommendations, fraud detection, customer support.
7. **Notification Service**: Multi-channel (Email, SMS, Push) event-driven alerts.

## Tech Stack
- **Backend Framework**: NestJS + TypeScript
- **Databases**: PostgreSQL (Relational), MongoDB (Document), Redis (Cache/Queue), Elasticsearch (Search)
- **Message Broker**: Apache Kafka
- **Orchestration**: Kubernetes + Helm
- **Monitoring**: Prometheus, Grafana, Jaeger
