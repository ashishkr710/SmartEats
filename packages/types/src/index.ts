// ─── User Types ───────────────────────────────────────────────────────────────

export type UserRole = 'CUSTOMER' | 'DRIVER' | 'RESTAURANT_OWNER' | 'ADMIN';

export interface UserSummary {
  id: string;
  email: string;
  role: UserRole;
}

// ─── Order Types ──────────────────────────────────────────────────────────────

export type OrderStatus =
  | 'PENDING'
  | 'PAYMENT_FAILED'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY'
  | 'DRIVER_ASSIGNED'
  | 'PICKED_UP'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REFUNDED';

export type PaymentMethod = 'CREDIT_CARD' | 'DEBIT_CARD' | 'UPI' | 'CASH' | 'WALLET';
export type PaymentStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED' | 'PARTIAL_REFUND';

// ─── Delivery Types ───────────────────────────────────────────────────────────

export type DeliveryStatus =
  | 'ASSIGNED'
  | 'ACCEPTED'
  | 'AT_PICKUP'
  | 'PICKED_UP'
  | 'AT_DROPOFF'
  | 'DELIVERED'
  | 'FAILED';

export type VehicleType = 'BIKE' | 'SCOOTER' | 'CAR' | 'BICYCLE';

// ─── Location Types ───────────────────────────────────────────────────────────

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface Address {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  latitude: number;
  longitude: number;
}

// ─── Restaurant Types ─────────────────────────────────────────────────────────

export type CuisineType =
  | 'INDIAN'
  | 'CHINESE'
  | 'ITALIAN'
  | 'MEXICAN'
  | 'THAI'
  | 'JAPANESE'
  | 'AMERICAN'
  | 'MEDITERRANEAN'
  | 'FAST_FOOD'
  | 'DESSERTS'
  | 'BEVERAGES'
  | 'VEGAN'
  | 'OTHER';

export type SpiceLevel = 'NONE' | 'MILD' | 'MEDIUM' | 'HOT' | 'EXTRA_HOT';

// ─── Kafka Event Types ────────────────────────────────────────────────────────

export interface KafkaEventEnvelope<T = unknown> {
  eventId: string;
  eventType: string;
  version: string;
  correlationId: string;
  causationId?: string;
  timestamp: string;
  source: string;
  payload: T;
}

export interface OrderCreatedPayload {
  orderId: string;
  customerId: string;
  restaurantId: string;
  total: number;
  currency: string;
}

export interface PaymentCompletedPayload {
  orderId: string;
  customerId: string;
  restaurantId: string;
  amount: number;
  paymentIntentId: string;
}

export interface DriverAssignedPayload {
  orderId: string;
  deliveryId: string;
  driverId: string;
  estimatedDeliveryAt: string;
}

export interface FraudDetectedPayload {
  orderId: string;
  customerId: string;
  fraudScore: number;
  fraudType: string;
  recommendedAction: 'ALLOW' | 'REVIEW' | 'BLOCK';
}

// ─── API Response Types ───────────────────────────────────────────────────────

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  timestamp: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  timestamp: string;
  path: string;
}

// ─── Notification Types ───────────────────────────────────────────────────────

export type NotificationChannel = 'EMAIL' | 'SMS' | 'PUSH';
export type NotificationPriority = 'HIGH' | 'NORMAL' | 'LOW';

export interface NotificationRequestedPayload {
  recipientId: string;
  channels: NotificationChannel[];
  template: string;
  data: Record<string, unknown>;
  priority: NotificationPriority;
  scheduledAt?: string;
}
