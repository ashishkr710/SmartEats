# SmartEats Mobile App Requirements

This document outlines the product requirements, features, and technical constraints for the SmartEats Mobile Applications (Customer App & Driver App). It is intended for iOS (Swift/SwiftUI) and Android (Kotlin/Jetpack Compose) or Cross-platform (Flutter/React Native) developers.

---

## 1. Customer App (iOS & Android)

The Customer App is the primary way users will interact with SmartEats, discover food, and place orders.

### 1.1 Core Features
- **User Authentication:** Login, Registration, and Password Reset (JWT-based).
- **Profile Management:** Update personal details, save delivery addresses, and manage payment methods (Stripe integration).
- **Home Feed & Discovery:** 
  - Display AI-driven personalized "Recommended for You" carousels.
  - Browse restaurants by category, rating, and delivery time.
- **AI Natural Language Search:** A dedicated search bar where users can type complex queries (e.g., *"Healthy vegan options under $20 nearby"*).
- **Restaurant Menu View:** View items, categories, prices, and add items to the cart.
- **Cart & Checkout:** Review order, apply promo codes, select delivery address, and pay via Stripe.
- **Order History & Receipts:** View past orders and download receipts.
- **AI Support Chat:** In-app chat interface to resolve order issues, powered by the AI Service.

### 1.2 Real-Time Order Tracking (Crucial)
- **Live Map:** Once an order is out for delivery, show a Google Maps / Apple Maps view with the driver's current location.
- **WebSocket Integration:** Connect to `wss://api.smarteats.app/deliveries/ws` to receive live coordinate updates and animate the driver's vehicle marker smoothly.
- **Status Updates:** Visual timeline showing Order Placed ➔ Preparing ➔ Picked Up ➔ Delivered.

### 1.3 Push Notifications (FCM/APNs)
- Request notification permissions on onboarding.
- Register the device token with the backend.
- Handle notifications for: Order confirmations, driver assignments, and delivery arrivals.

---

## 2. Driver App (iOS & Android)

The Driver App is used by delivery partners to receive and fulfill orders.

### 2.1 Core Features
- **Driver Authentication:** Secure login for approved drivers.
- **Shift Management:** Toggle "Online" / "Offline" status to start receiving orders.
- **Order Dispatch:** Receive full-screen push alerts when an order is assigned, with Accept/Reject buttons.
- **Earnings Dashboard:** View daily/weekly earnings and payout history.

### 2.2 Navigation & Fulfillment
- **Restaurant Routing:** Integrated turn-by-turn navigation (or deep-linking to Google Maps/Waze) to the restaurant.
- **Order Pickup:** Ability to scan a receipt or swipe to confirm the order has been picked up.
- **Customer Routing:** Navigation to the customer's delivery address.
- **Proof of Delivery:** Option to take a photo of the delivered food if the customer requested "Leave at door".

### 2.3 Live Location Streaming
- **Background Location:** The app MUST track the driver's GPS coordinates even when the app is in the background.
- **WebSocket Emitter:** Connect to the WebSocket server and emit `location_update` events (lat/lng) every 5-10 seconds while on an active delivery.

---

## 3. Technical Requirements & Constraints
- **Offline Resilience:** The apps should handle poor network conditions gracefully, caching menu data where appropriate and queuing driver location updates if the connection drops.
- **Token Refresh Flow:** Must silently handle `401 Unauthorized` responses by using the Refresh Token to get a new Access Token and retrying the request without forcing the user to log in again.
- **UI/UX:** Must adhere to modern design guidelines (Material Design 3 for Android, Human Interface Guidelines for iOS) with support for Dark Mode.
- **Error Handling:** Form fields must show specific validation errors returned from the backend's JSON error schema.
