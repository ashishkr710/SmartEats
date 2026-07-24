# SmartEats Performance Testing (k6)

This directory contains load testing scripts using [k6](https://k6.io/).

## Prerequisites
- Install k6: `choco install k6` (Windows) or `brew install k6` (Mac).

## Running Tests

### Smoke Test (Basic health checks)
```bash
k6 run smoke-test.js
```

### Load Test (Auth Service)
```bash
k6 run auth-load-test.js
```

### Spike Test (Sudden traffic surge)
```bash
k6 run spike-test.js
```

### Environment Variables
You can override the target API URL by passing `API_URL`:
```bash
k6 run -e API_URL=http://api.smarteats.app smoke-test.js
```
