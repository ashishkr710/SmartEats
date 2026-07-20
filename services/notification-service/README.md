# Notification Service
## SmartEats Multi-Channel Notification Microservice

**Port**: 3007  
**Framework**: NestJS 10  
**Database**: MongoDB  
**Queue**: BullMQ (Redis-backed)  
**Channels**: Email (SendGrid), SMS (Twilio), Push (FCM/APNs)  

---

## Overview

A Kafka consumer service that processes `notification.requested` events and delivers messages across multiple channels with retry logic and dead letter queue support.

### Key Features

- Multi-channel delivery (Email, SMS, Push)
- Handlebars template engine
- BullMQ for reliable job processing
- Exponential backoff retry (3 attempts)
- Dead Letter Queue for failed notifications
- Scheduled/delayed notifications
- Delivery tracking in MongoDB

---

## Notification Templates

| Template Name         | Channel     | Trigger Event               |
|-----------------------|-------------|-----------------------------|
| `welcome`             | Email       | user.created                |
| `email-verification`  | Email       | user.created                |
| `order-confirmed`     | Email, Push | payment.completed           |
| `driver-assigned`     | Push        | driver.assigned             |
| `order-picked-up`     | Push        | order.picked_up             |
| `order-delivered`     | Email, Push | order.delivered             |
| `forgot-password`     | Email       | forgotPassword called       |
| `order-cancelled`     | Email, Push | order.cancelled             |
| `refund-processed`    | Email       | payment.refunded            |
| `new-order`           | Push        | order.created (to driver)   |
| `fraud-alert`         | Email       | fraud.detected (to admin)   |

---

## Retry Strategy

```
Attempt 1: Immediate
Attempt 2: 30 second delay
Attempt 3: 5 minute delay
→ After 3 failures: Move to Dead Letter Queue
```

DLQ jobs are stored in MongoDB as `notification_logs` with `status: "dlq"`.

---

## Kafka Events Consumed

| Topic                     | Handler                     |
|---------------------------|-----------------------------|
| `notification.requested`  | Queue notification delivery |
| `user.created`            | Send welcome email          |
| `order.delivered`         | Send delivery confirmation  |
| `fraud.detected`          | Send admin alert            |

---

## Development Setup

```bash
# Start dependencies
docker-compose -f ../../docker-compose.infra.yml up -d mongodb redis kafka

# Start service
pnpm dev
```

**Note**: For development, you can use SendGrid sandbox mode to avoid sending real emails.
