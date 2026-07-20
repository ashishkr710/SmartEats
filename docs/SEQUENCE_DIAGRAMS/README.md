# Sequence Diagrams
# SmartEats – AI-Powered Distributed Food Delivery Platform

All diagrams are written in [Mermaid](https://mermaid.js.org/) syntax.

---

## 1. User Registration Flow

```mermaid
sequenceDiagram
    participant C as Customer App
    participant GW as API Gateway
    participant AS as Auth Service
    participant DB as PostgreSQL
    participant R as Redis
    participant K as Kafka
    participant US as User Service
    participant NS as Notification Service

    C->>GW: POST /api/v1/auth/register
    GW->>GW: Rate limit check (5/min per IP)
    GW->>AS: Forward request
    AS->>DB: Check if email exists
    DB-->>AS: Not found
    AS->>AS: Hash password (bcrypt rounds=12)
    AS->>DB: INSERT users_auth
    DB-->>AS: User created
    AS->>AS: Generate JWT access + refresh token pair
    AS->>DB: INSERT refresh_token (hashed)
    AS->>K: Publish user.created event
    K->>US: Consume user.created
    US->>US: Create customer profile
    K->>NS: Consume notification.requested
    NS->>NS: Send welcome email (SendGrid)
    AS-->>GW: 201 { accessToken, refreshToken, user }
    GW-->>C: 201 Created
```

---

## 2. Order Placement Flow (Saga Pattern)

```mermaid
sequenceDiagram
    participant C as Customer App
    participant GW as API Gateway
    participant OS as Order Service
    participant R as Redis (Cart)
    participant RS as Restaurant Service
    participant PS as Payment (Stripe)
    participant K as Kafka
    participant RSTS as Restaurant (notification)
    participant NS as Notification Service
    participant AIS as AI Service (fraud)

    C->>GW: POST /api/v1/orders/checkout
    GW->>OS: Forward with JWT
    OS->>R: GET cart:{customer_id}
    R-->>OS: Cart items
    OS->>RS: POST /internal/inventory/validate
    RS-->>OS: All items available
    OS->>OS: Apply coupon (if any)
    OS->>OS: Calculate total
    OS->>OS: Generate idempotency key
    OS->>DB: BEGIN TRANSACTION
    OS->>DB: INSERT orders (status=PENDING)
    OS->>DB: INSERT order_items
    OS->>DB: INSERT outbox_events (order.created)
    OS->>DB: COMMIT

    par Async Fraud Check
        OS->>K: Publish order.created
        K->>AIS: Consume order.created
        AIS->>AIS: Calculate fraud score
        alt Fraud Detected
            AIS->>K: Publish fraud.detected
            K->>OS: Consume fraud.detected
            OS->>OS: Cancel order
        end
    and Payment Processing
        OS->>PS: Create PaymentIntent
        PS-->>OS: PaymentIntent ID
        OS->>PS: Confirm Payment
        PS-->>OS: Payment succeeded
        OS->>DB: Update order payment_status=COMPLETED
        OS->>K: Publish payment.completed
    end

    K->>RSTS: Notify restaurant (push + in-app)
    K->>NS: Send order confirmation email to customer
    OS-->>C: 201 { orderId, status: CONFIRMED }
```

---

## 3. Driver Assignment Flow

```mermaid
sequenceDiagram
    participant K as Kafka
    participant DS as Delivery Service
    participant R as Redis (GEO)
    participant AIS as AI Service
    participant D as Driver App
    participant OS as Order Service
    participant NS as Notification Service
    participant C as Customer App (WebSocket)

    K->>DS: Consume restaurant.accepted event
    DS->>R: GEORADIUS drivers:geo:{city} lat lng 5 km ASC
    R-->>DS: [driver_1, driver_2, driver_3, ...]
    DS->>R: GET driver:status:{id} for each
    R-->>DS: Filter online + available drivers
    DS->>AIS: POST /ai/driver-ranking
    AIS->>AIS: Score drivers (distance 40% + rating 30% + AI 30%)
    AIS-->>DS: Ranked driver list
    DS->>DS: Select top driver

    loop Retry until accepted (max 5 drivers)
        DS->>D: Push notification "New order available"
        D->>DS: WebSocket: accept/decline
        alt Driver Accepted
            DS->>DB: INSERT deliveries
            DS->>K: Publish driver.assigned
            break
        else Driver Declined or Timeout (30s)
            DS->>DS: Try next driver in ranked list
        end
    end

    K->>OS: Update order status=DRIVER_ASSIGNED
    K->>NS: Send driver details to customer
    K->>C: WebSocket: driver location + ETA
```

---

## 4. AI Natural Language Ordering

```mermaid
sequenceDiagram
    participant C as Customer App
    participant GW as API Gateway
    participant AIS as AI Service
    participant OAI as OpenAI API
    participant RS as Restaurant Service
    participant R as Redis (Cart)

    C->>GW: POST /api/v1/ai/nl-search
    Note over C: "spicy vegetarian pizza under ₹400 near me"
    GW->>AIS: Forward request with user context
    AIS->>AIS: Build prompt with user taste profile + location
    AIS->>OAI: Chat completion (function calling)
    Note over OAI: Extract: {dietary, spice, cuisine, maxPrice, geo}
    OAI-->>AIS: Structured filter parameters
    AIS->>RS: GET /restaurants?dietary=veg&spice=high&maxPrice=400&lat=...
    RS->>RS: Elasticsearch query with filters
    RS-->>AIS: Matching menu items + restaurants
    AIS->>AIS: Re-rank by personalization score (taste profile)
    AIS->>AIS: Store conversation context (MongoDB)
    AIS-->>C: Curated results with AI explanation

    opt Add to Cart
        C->>GW: POST /api/v1/cart/add
        GW->>R: HSET cart:{customerId} itemId quantity
        R-->>C: Cart updated
        AIS->>C: Smart cart suggestions
    end
```

---

## 5. Real-Time Delivery Tracking

```mermaid
sequenceDiagram
    participant DA as Driver App
    participant DS as Delivery Service (WS)
    participant R as Redis GEO
    participant K as Kafka
    participant C as Customer App (WS)

    DA->>DS: WebSocket connect (authenticate with JWT)
    DS->>DS: Join room: delivery:{orderId}
    C->>DS: WebSocket connect (authenticate with JWT)
    DS->>DS: Join room: delivery:{orderId} (readonly)

    loop Every 5 seconds
        DA->>DS: location.update { lat, lng, speed, heading }
        DS->>R: GEOADD drivers:geo:{city} lng lat {driverId}
        DS->>R: HSET driver:status:{driverId} lastSeen {ts}
        DS->>DS: Recalculate ETA (ML model)
        DS->>C: Emit driver.location + new ETA
        DS->>K: Publish driver.location.updated (analytics)
    end

    DA->>DS: Emit order.picked_up
    DS->>K: Publish order.picked_up
    DS->>C: Emit order status update

    DA->>DS: Emit order.delivered { photo: base64 }
    DS->>K: Publish order.delivered
    DS->>C: Emit order.delivered
    DS->>DS: Close WebSocket rooms
```

---

*End of SEQUENCE_DIAGRAMS.md*
