# Database Schema Design
# SmartEats – AI-Powered Distributed Food Delivery Platform

**Version**: 1.0.0  
**Date**: 2026-07-21

---

## 1. Auth Service Database (`smarteats_auth`)

### Table: `users_auth`

```sql
CREATE TABLE users_auth (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         VARCHAR(255) NOT NULL UNIQUE,
  phone         VARCHAR(20) UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          user_role NOT NULL DEFAULT 'CUSTOMER',
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  is_verified   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at    TIMESTAMPTZ
);

CREATE TYPE user_role AS ENUM ('CUSTOMER', 'DRIVER', 'RESTAURANT_OWNER', 'ADMIN');
CREATE INDEX idx_users_auth_email ON users_auth(email);
CREATE INDEX idx_users_auth_role ON users_auth(role);
```

### Table: `refresh_tokens`

```sql
CREATE TABLE refresh_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users_auth(id) ON DELETE CASCADE,
  token_hash  VARCHAR(255) NOT NULL UNIQUE,
  family      UUID NOT NULL,           -- For token family rotation
  is_revoked  BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ip_address  INET,
  user_agent  TEXT
);

CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_family ON refresh_tokens(family);
```

### Table: `password_reset_tokens`

```sql
CREATE TABLE password_reset_tokens (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users_auth(id) ON DELETE CASCADE,
  otp_hash   VARCHAR(255) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## 2. User Service Database (`smarteats_users`)

### Table: `customers`

```sql
CREATE TABLE customers (
  id                UUID PRIMARY KEY,   -- matches auth service user ID
  first_name        VARCHAR(100) NOT NULL,
  last_name         VARCHAR(100) NOT NULL,
  phone             VARCHAR(20),
  avatar_url        VARCHAR(500),
  date_of_birth     DATE,
  ai_taste_profile  JSONB DEFAULT '{}', -- {spice_level, dietary, cuisine_preferences}
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Table: `customer_addresses`

```sql
CREATE TABLE customer_addresses (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id  UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  label        VARCHAR(50) NOT NULL,  -- 'Home', 'Work', 'Other'
  line1        VARCHAR(255) NOT NULL,
  line2        VARCHAR(255),
  city         VARCHAR(100) NOT NULL,
  state        VARCHAR(100) NOT NULL,
  postal_code  VARCHAR(20) NOT NULL,
  country      CHAR(2) NOT NULL DEFAULT 'IN',
  latitude     DECIMAL(10, 8) NOT NULL,
  longitude    DECIMAL(11, 8) NOT NULL,
  is_default   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_customer_addresses_customer_id ON customer_addresses(customer_id);
```

### Table: `drivers`

```sql
CREATE TABLE drivers (
  id              UUID PRIMARY KEY,   -- matches auth service user ID
  first_name      VARCHAR(100) NOT NULL,
  last_name       VARCHAR(100) NOT NULL,
  phone           VARCHAR(20) NOT NULL,
  avatar_url      VARCHAR(500),
  vehicle_type    vehicle_type NOT NULL,
  vehicle_number  VARCHAR(20) NOT NULL,
  license_number  VARCHAR(50) NOT NULL,
  is_online       BOOLEAN NOT NULL DEFAULT FALSE,
  rating          DECIMAL(3, 2) NOT NULL DEFAULT 5.00,
  total_deliveries INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TYPE vehicle_type AS ENUM ('BIKE', 'SCOOTER', 'CAR', 'BICYCLE');
```

### Table: `restaurant_owners`

```sql
CREATE TABLE restaurant_owners (
  id          UUID PRIMARY KEY,   -- matches auth service user ID
  first_name  VARCHAR(100) NOT NULL,
  last_name   VARCHAR(100) NOT NULL,
  phone       VARCHAR(20) NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## 3. Restaurant Service Database (`smarteats_restaurants`)

### Table: `restaurants`

```sql
CREATE TABLE restaurants (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id        UUID NOT NULL,           -- FK to user-service (API call)
  name            VARCHAR(255) NOT NULL,
  slug            VARCHAR(255) NOT NULL UNIQUE,
  description     TEXT,
  cuisine_types   cuisine_type[] NOT NULL,
  phone           VARCHAR(20) NOT NULL,
  email           VARCHAR(255),
  logo_url        VARCHAR(500),
  cover_url       VARCHAR(500),
  address_line1   VARCHAR(255) NOT NULL,
  address_line2   VARCHAR(255),
  city            VARCHAR(100) NOT NULL,
  state           VARCHAR(100) NOT NULL,
  postal_code     VARCHAR(20) NOT NULL,
  country         CHAR(2) NOT NULL DEFAULT 'IN',
  location        GEOGRAPHY(POINT, 4326) NOT NULL,  -- PostGIS
  avg_rating      DECIMAL(3, 2) NOT NULL DEFAULT 0,
  total_reviews   INTEGER NOT NULL DEFAULT 0,
  min_order_value DECIMAL(10, 2) NOT NULL DEFAULT 0,
  delivery_fee    DECIMAL(10, 2) NOT NULL DEFAULT 0,
  delivery_radius INTEGER NOT NULL DEFAULT 5000,     -- meters
  avg_prep_time   INTEGER NOT NULL DEFAULT 30,       -- minutes
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ
);

CREATE TYPE cuisine_type AS ENUM (
  'INDIAN', 'CHINESE', 'ITALIAN', 'MEXICAN', 'THAI',
  'JAPANESE', 'AMERICAN', 'MEDITERRANEAN', 'FAST_FOOD',
  'DESSERTS', 'BEVERAGES', 'VEGAN', 'OTHER'
);

CREATE INDEX idx_restaurants_location ON restaurants USING GIST(location);
CREATE INDEX idx_restaurants_is_active ON restaurants(is_active);
CREATE INDEX idx_restaurants_owner_id ON restaurants(owner_id);
```

### Table: `menu_categories`

```sql
CREATE TABLE menu_categories (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name          VARCHAR(100) NOT NULL,
  description   TEXT,
  sort_order    INTEGER NOT NULL DEFAULT 0,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_menu_categories_restaurant_id ON menu_categories(restaurant_id);
```

### Table: `menu_items`

```sql
CREATE TABLE menu_items (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id   UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  category_id     UUID NOT NULL REFERENCES menu_categories(id),
  name            VARCHAR(255) NOT NULL,
  description     TEXT,
  price           DECIMAL(10, 2) NOT NULL,
  original_price  DECIMAL(10, 2),     -- for displaying discounts
  image_url       VARCHAR(500),
  is_veg          BOOLEAN NOT NULL DEFAULT FALSE,
  is_vegan        BOOLEAN NOT NULL DEFAULT FALSE,
  is_gluten_free  BOOLEAN NOT NULL DEFAULT FALSE,
  spice_level     spice_level NOT NULL DEFAULT 'MEDIUM',
  calories        INTEGER,
  tags            TEXT[],
  stock_count     INTEGER,            -- NULL means unlimited
  is_available    BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order      INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TYPE spice_level AS ENUM ('NONE', 'MILD', 'MEDIUM', 'HOT', 'EXTRA_HOT');
CREATE INDEX idx_menu_items_restaurant_id ON menu_items(restaurant_id);
CREATE INDEX idx_menu_items_category_id ON menu_items(category_id);
CREATE INDEX idx_menu_items_is_available ON menu_items(is_available);
```

### Table: `restaurant_hours`

```sql
CREATE TABLE restaurant_hours (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  day_of_week   SMALLINT NOT NULL,  -- 0=Sunday, 6=Saturday
  open_time     TIME NOT NULL,
  close_time    TIME NOT NULL,
  is_closed     BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE(restaurant_id, day_of_week)
);
```

### Table: `reviews`

```sql
CREATE TABLE reviews (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  customer_id   UUID NOT NULL,
  order_id      UUID NOT NULL UNIQUE,  -- one review per order
  food_rating   SMALLINT NOT NULL CHECK (food_rating BETWEEN 1 AND 5),
  delivery_rating SMALLINT NOT NULL CHECK (delivery_rating BETWEEN 1 AND 5),
  comment       TEXT,
  is_flagged    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reviews_restaurant_id ON reviews(restaurant_id);
```

---

## 4. Order Service Database (`smarteats_orders`)

### Table: `orders`

```sql
CREATE TABLE orders (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key  VARCHAR(255) NOT NULL UNIQUE,
  customer_id      UUID NOT NULL,
  restaurant_id    UUID NOT NULL,
  driver_id        UUID,
  status           order_status NOT NULL DEFAULT 'PENDING',
  
  -- Address snapshot (denormalized to preserve history)
  delivery_address JSONB NOT NULL,
  
  -- Pricing
  subtotal         DECIMAL(10, 2) NOT NULL,
  delivery_fee     DECIMAL(10, 2) NOT NULL,
  platform_fee     DECIMAL(10, 2) NOT NULL DEFAULT 0,
  discount         DECIMAL(10, 2) NOT NULL DEFAULT 0,
  tax              DECIMAL(10, 2) NOT NULL DEFAULT 0,
  total            DECIMAL(10, 2) NOT NULL,
  
  -- Payment
  payment_method   payment_method NOT NULL,
  payment_status   payment_status NOT NULL DEFAULT 'PENDING',
  payment_intent_id VARCHAR(255),  -- Stripe
  
  -- Coupon
  coupon_code      VARCHAR(50),
  coupon_id        UUID,
  
  -- Timing
  estimated_delivery_at TIMESTAMPTZ,
  accepted_at      TIMESTAMPTZ,
  picked_up_at     TIMESTAMPTZ,
  delivered_at     TIMESTAMPTZ,
  cancelled_at     TIMESTAMPTZ,
  
  -- Metadata
  cancellation_reason TEXT,
  notes            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TYPE order_status AS ENUM (
  'PENDING', 'PAYMENT_FAILED', 'CONFIRMED', 'PREPARING',
  'READY', 'DRIVER_ASSIGNED', 'PICKED_UP', 'DELIVERED', 'CANCELLED', 'REFUNDED'
);
CREATE TYPE payment_method AS ENUM ('CREDIT_CARD', 'DEBIT_CARD', 'UPI', 'CASH', 'WALLET');
CREATE TYPE payment_status AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'REFUNDED', 'PARTIAL_REFUND');

CREATE INDEX idx_orders_customer_id ON orders(customer_id);
CREATE INDEX idx_orders_restaurant_id ON orders(restaurant_id);
CREATE INDEX idx_orders_driver_id ON orders(driver_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_created_at ON orders(created_at DESC);
```

### Table: `order_items`

```sql
CREATE TABLE order_items (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id      UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id  UUID NOT NULL,
  name          VARCHAR(255) NOT NULL,  -- snapshot
  price         DECIMAL(10, 2) NOT NULL, -- price at time of order
  quantity      SMALLINT NOT NULL,
  subtotal      DECIMAL(10, 2) NOT NULL,
  notes         TEXT
);

CREATE INDEX idx_order_items_order_id ON order_items(order_id);
```

### Table: `coupons`

```sql
CREATE TABLE coupons (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code             VARCHAR(50) NOT NULL UNIQUE,
  description      TEXT,
  discount_type    discount_type NOT NULL,
  discount_value   DECIMAL(10, 2) NOT NULL,  -- percentage or flat
  min_order_value  DECIMAL(10, 2) NOT NULL DEFAULT 0,
  max_discount     DECIMAL(10, 2),            -- cap for percentage
  usage_limit      INTEGER,                   -- NULL = unlimited
  usage_count      INTEGER NOT NULL DEFAULT 0,
  per_user_limit   INTEGER NOT NULL DEFAULT 1,
  valid_from       TIMESTAMPTZ NOT NULL,
  valid_until      TIMESTAMPTZ NOT NULL,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  restaurant_id    UUID,                      -- NULL = platform-wide
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TYPE discount_type AS ENUM ('PERCENTAGE', 'FLAT');
```

### Table: `order_status_history`

```sql
CREATE TABLE order_status_history (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id   UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status     order_status NOT NULL,
  changed_by UUID,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metadata   JSONB DEFAULT '{}'
);

CREATE INDEX idx_order_status_history_order_id ON order_status_history(order_id);
```

---

## 5. Delivery Service Database (`smarteats_delivery`)

### Table: `deliveries`

```sql
CREATE TABLE deliveries (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id         UUID NOT NULL UNIQUE,
  driver_id        UUID NOT NULL,
  status           delivery_status NOT NULL DEFAULT 'ASSIGNED',
  
  -- Location snapshots
  pickup_location  GEOGRAPHY(POINT, 4326) NOT NULL,
  dropoff_location GEOGRAPHY(POINT, 4326) NOT NULL,
  
  -- Timing
  assigned_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  accepted_at      TIMESTAMPTZ,
  picked_up_at     TIMESTAMPTZ,
  delivered_at     TIMESTAMPTZ,
  estimated_at     TIMESTAMPTZ,
  
  -- Distance & earnings
  distance_km      DECIMAL(8, 2),
  earnings         DECIMAL(10, 2),
  
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TYPE delivery_status AS ENUM (
  'ASSIGNED', 'ACCEPTED', 'AT_PICKUP', 'PICKED_UP', 'AT_DROPOFF', 'DELIVERED', 'FAILED'
);
```

### Table: `driver_location_history`

```sql
CREATE TABLE driver_location_history (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id   UUID NOT NULL,
  delivery_id UUID,
  location    GEOGRAPHY(POINT, 4326) NOT NULL,
  speed_kmh   DECIMAL(5, 2),
  heading     DECIMAL(5, 2),
  accuracy    DECIMAL(5, 2),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Partition by recorded_at (monthly) for performance
CREATE INDEX idx_driver_location_history_driver_id ON driver_location_history(driver_id, recorded_at DESC);
```

---

## 6. Redis Data Structures

### Cart (Hash)
```
Key:    cart:{customer_id}
Type:   Hash
Field:  {menu_item_id}
Value:  JSON { qty, name, price, notes }
TTL:    1800s (30 minutes)
```

### Driver Location (GEO)
```
Key:    drivers:geo:{city}
Type:   Sorted Set (GEO)
Member: {driver_id}
Score:  GEO encoded lat/lng
TTL:    None (managed by driver heartbeat)
```

### Driver Status (Hash)
```
Key:    driver:status:{driver_id}
Type:   Hash
Fields: { status, orderId, lastSeen, vehicleType }
TTL:    60s (refreshed by heartbeat)
```

### Rate Limiting (Sorted Set)
```
Key:    rate_limit:{endpoint}:{identifier}
Type:   Sorted Set
Member: {timestamp}:{uuid}
Score:  Unix timestamp
```

### Session / JWT Blacklist (Set)
```
Key:    jwt:blacklist:{jti}
Type:   String ("1")
TTL:    Matches JWT expiry
```

### Restaurant Cache (String)
```
Key:    restaurant:{id}
Type:   String (JSON serialized)
TTL:    300s (5 minutes)
```

---

## 7. MongoDB Collections (AI & Notification Service)

### Collection: `conversations` (AI Service)

```javascript
{
  _id: ObjectId,
  sessionId: String,        // UUID
  customerId: String,
  type: "support" | "ordering" | "recommendation",
  messages: [
    {
      role: "user" | "assistant" | "system",
      content: String,
      timestamp: Date,
      tokenCount: Number
    }
  ],
  metadata: {
    restaurantContext: String,
    cartSnapshot: Object,
    resolvedAt: Date
  },
  createdAt: Date,
  updatedAt: Date,
  expiresAt: Date           // TTL index: 7 days
}
```

### Collection: `notification_logs` (Notification Service)

```javascript
{
  _id: ObjectId,
  type: "email" | "sms" | "push",
  recipientId: String,
  template: String,
  payload: Object,
  status: "pending" | "sent" | "failed" | "dlq",
  attempts: Number,
  lastAttemptAt: Date,
  sentAt: Date,
  error: String,
  kafkaEvent: {
    topic: String,
    partition: Number,
    offset: String
  },
  createdAt: Date
}
```

---

*End of DATABASE.md v1.0.0*
