import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '10s', target: 0 },   // Baseline
    { duration: '10s', target: 200 }, // Spike
    { duration: '30s', target: 200 }, // Hold spike
    { duration: '10s', target: 0 },   // Scale down
  ],
};

const BASE_URL = __ENV.API_URL || 'http://localhost:3001';

export default function () {
  const res = http.get(`${BASE_URL}/api/v1/health`);
  check(res, {
    'status is 200': (r) => r.status === 200,
  });
  sleep(0.5);
}
