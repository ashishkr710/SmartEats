# ADR-001: NestJS as Backend Framework

**Status**: ACCEPTED  
**Date**: 2026-07-21  
**Deciders**: Engineering Team  
**Tags**: framework, backend, typescript

---

## Context

We need to choose a backend framework for 8 microservices in TypeScript. The framework must support:
- Modular architecture with dependency injection
- Easy testing (unit, integration, e2e)
- Built-in support for REST, WebSockets, and microservice patterns
- Swagger/OpenAPI generation
- Consistent patterns across all services

## Decision

We will use **NestJS 10** as the backend framework for all services.

## Alternatives Considered

### Express.js
- **Pro**: Minimal, flexible, large ecosystem
- **Con**: No dependency injection, no module system, no standard patterns, requires significant boilerplate for each service, difficult to enforce consistency

### Fastify
- **Pro**: Very high performance (2x Express)
- **Con**: No built-in DI container, no module system, plugin ecosystem less mature for microservices patterns

### Hono
- **Pro**: Extremely lightweight, edge-compatible
- **Con**: Very new, no built-in DI, no enterprise patterns

### NestJS ✅ (Chosen)
- **Pro**: Built-in DI, module system, decorators, guards, interceptors, pipes, Swagger auto-generation, microservice transports (Kafka, Redis), strong TypeScript support, large ecosystem
- **Con**: Learning curve, slightly more opinionated, ~15% overhead vs raw Fastify

## Consequences

**Positive**:
- Consistent patterns across all 8 services
- Built-in Kafka microservice transport via `@nestjs/microservices`
- Auto-generated Swagger docs via `@nestjs/swagger`
- Easy unit testing with `@nestjs/testing`
- Guards for auth, Pipes for validation, Interceptors for logging — all built-in

**Negative**:
- ~15% performance overhead vs Fastify (acceptable for our use case)
- Team must learn NestJS decorators and module patterns
- Slightly verbose for simple endpoints

## Implementation Notes

```typescript
// Standard service module pattern
@Module({
  imports: [TypeOrmModule.forFeature([Order])],
  controllers: [OrderController],
  providers: [OrderService, OrderRepository],
  exports: [OrderService],
})
export class OrderModule {}
```
