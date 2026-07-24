import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '30s', target: 50 }, // Ramp up
    { duration: '1m', target: 50 },  // Hold
    { duration: '30s', target: 0 },  // Ramp down
  ],
};

const BASE_URL = __ENV.API_URL || 'http://localhost:3001';

export default function () {
  const payload = JSON.stringify({
    email: `testuser_${__VU}_${__ITER}@smarteats.app`,
    password: 'Password123!',
  });

  const headers = { 'Content-Type': 'application/json' };

  // This is a simulated load test hitting login (expecting 401/404 if not registered, but testing load)
  const res = http.post(`${BASE_URL}/api/v1/auth/login`, payload, { headers });
  
  check(res, {
    'response time < 500ms': (r) => r.timings.duration < 500,
  });
  
  sleep(1);
}
