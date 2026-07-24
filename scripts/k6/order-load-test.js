import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '1m', target: 100 }, 
    { duration: '2m', target: 100 },
    { duration: '1m', target: 0 }, 
  ],
};

const BASE_URL = __ENV.API_URL || 'http://localhost:3004';

export default function () {
  const payload = JSON.stringify({
    restaurantId: 'rest-123',
    items: [{ menuItemId: 'item-1', quantity: 2 }],
  });

  const headers = { 'Content-Type': 'application/json' };

  const res = http.post(`${BASE_URL}/api/v1/orders`, payload, { headers });
  
  check(res, {
    'response time < 1000ms': (r) => r.timings.duration < 1000,
  });
  
  sleep(1);
}
