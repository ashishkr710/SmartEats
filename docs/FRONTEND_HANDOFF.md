# SmartEats Client Integration & Handoff Guide

This document is designed for Frontend (Web) and Mobile (iOS/Android) development teams. It outlines the core features, API endpoints, authentication flows, and requirements for integrating with the SmartEats backend infrastructure.

---

## 🌍 Base URLs & Environments

All API requests route through the NGINX API Gateway (Ingress).

- **Local Development:** `http://localhost:<PORT>/api/v1/<service>`
- **Staging/Production:** `https://api.smarteats.app/api/v1/<service>`

*Note: All APIs are documented using Swagger. You can append `/docs` to any service route (e.g., `https://api.smarteats.app/api/v1/auth/docs`) to view the interactive OpenAPI specification.*

---

## 🔐 Authentication Flow (JWT)

The platform uses short-lived **Access Tokens** and long-lived **Refresh Tokens**.

1. **Login/Register (`/api/v1/auth/login`)**:
   - Returns an `access_token` (e.g., expires in 15m) and a `refresh_token` (e.g., expires in 7d).
2. **Authenticated Requests**:
   - Pass the access token in the header: `Authorization: Bearer <access_token>`.
3. **Token Refresh (`/api/v1/auth/refresh`)**:
   - When an API returns `401 Unauthorized`, the client must call the refresh endpoint with the `refresh_token` to get a new `access_token` and retry the failed request transparently.
4. **Logout (`/api/v1/auth/logout`)**:
   - Invalidates the refresh token in Redis. Clients should clear local storage.

---

## 📱 Required Client Applications

The backend supports 3 distinct user roles. The UI team should build interfaces for:

### 1. Customer App (Mobile / Web)
- **Browse & Search:** Geolocated restaurant search (`/restaurants/nearby`) and AI Natural Language search (`/ai/search`).
- **Cart & Checkout:** Manage cart items and submit orders (`/orders`).
- **Order Tracking:** Track delivery status and view driver location on a map.
- **AI Support:** Interacting with the AI customer support chatbot (`/ai/chat`).

### 2. Driver App (Mobile)
- **Status Management:** Toggle active/inactive status.
- **Order Acceptance:** Receive assigned orders.
- **Location Sync:** Stream real-time GPS coordinates to the Delivery Service (`/deliveries/:id/location`).
- **Fulfillment:** Mark orders as `PICKED_UP` and `DELIVERED`.

### 3. Restaurant Portal (Web / Tablet)
- **Menu Management:** CRUD operations for categories and menu items (`/restaurants/:id/menu`).
- **Order Management:** View incoming orders in real-time, accept/reject them, and mark them as ready for pickup.
- **Analytics:** View sales, ratings, and AI-driven recommendations for menu improvements.

---

## 🤖 AI Features Integration

SmartEats is heavily AI-driven. Clients must integrate the following AI capabilities:

### Natural Language Search
Instead of users clicking filters, they can type queries like *"I want spicy Indian food under $15"*.
- **Endpoint:** `POST /api/v1/ai/search`
- **Client Action:** Send the user's raw string. The backend uses LLMs to parse the intent, convert it to database filters, and returns structured data to render the restaurant list.

### Customer Support Chat
A conversational agent with short-term memory (7-day TTL).
- **Endpoint:** `POST /api/v1/ai/chat`
- **Client Action:** Send the user's `message` and their `userId`. Render the response in a standard chat UI format. The backend handles message history and context.

### Personalized Recommendations
- **Endpoint:** `GET /api/v1/ai/recommendations`
- **Client Action:** Display these dynamically in a "Recommended for You" carousel on the home screen.

---

## 📡 Real-Time WebSockets (Driver Tracking)

For live order tracking on the map, the client must use WebSockets instead of HTTP polling.

- **WebSocket URL:** `wss://api.smarteats.app/deliveries/ws`
- **Flow:**
  1. Driver app emits `location_update` events containing `{ lat, lng, orderId }`.
  2. Customer app listens to `driver_location` events for their active `orderId`.
  3. Map UI smoothly animates the driver marker based on coordinates.

---

## 🔔 Push Notifications

The backend `notification-service` handles push notifications asynchronously via Kafka.
- **Client Requirement:** On app launch, request Push Notification permissions from iOS/Android.
- **Registration:** Send the device's FCM/APNs token to the User profile (`PUT /api/v1/users/me/device-token`).
- **Handling:** Clients should handle incoming push notifications (e.g., "Driver is approaching") and update the local UI state dynamically.

---

## 📝 Error Handling Guidelines
- Expect standard HTTP status codes (`400` Bad Request, `401` Unauthorized, `403` Forbidden, `404` Not Found, `500` Internal Error).
- Error responses will follow a strict JSON format:
  ```json
  {
    "statusCode": 400,
    "timestamp": "2023-10-01T12:00:00Z",
    "path": "/api/v1/orders",
    "message": ["quantity must be greater than 0"]
  }
  ```
- **Validation:** Rely on backend validation errors (returned in the `message` array) to highlight specific form fields in the UI.

---

## 🚀 Next Steps for Frontend Teams
1. Run the backend locally using `docker-compose up -d`.
2. Open the Swagger UI for the **Auth Service** and create a test user.
3. Obtain the JWT and explore the API schemas to build out your TypeScript interfaces/types.
