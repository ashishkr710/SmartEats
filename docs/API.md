# SmartEats API Reference

SmartEats exposes REST APIs for all 7 microservices. Full OpenAPI/Swagger documentation is available dynamically at runtime.

## Accessing Swagger UI
When services are running, append `/api/docs` to any service URL:
- Auth: `http://localhost:3001/api/docs`
- User: `http://localhost:3002/api/docs`
- Restaurant: `http://localhost:3003/api/docs`
- Order: `http://localhost:3004/api/docs`
- Delivery: `http://localhost:3005/api/docs`
- AI: `http://localhost:3006/api/docs`
- Notification: `http://localhost:3007/api/docs`

## API Gateways / Ingress
In Kubernetes, all APIs are unified under `api.smarteats.app` (e.g., `api.smarteats.app/api/v1/orders`).

## Common Headers
- `Authorization: Bearer <token>` (Required for all protected endpoints)
- `Content-Type: application/json`

## Health Checks
Every service provides a standard health check endpoint at `GET /api/v1/health` used by Kubernetes liveness/readiness probes.
