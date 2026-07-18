import http from 'k6/http';
import { check } from 'k6';

export const options = {
  scenarios: {
    final_share: {
      executor: 'per-vu-iterations',
      vus: 100,
      iterations: 1,
      maxDuration: '30s',
    },
  },
  thresholds: { http_req_failed: ['rate<1.0'] },
};

export default function () {
  const base = __ENV.BASE_URL || 'http://localhost:8080';
  const token = __ENV[`TOKEN_${__VU}`] || __ENV.ACCESS_TOKEN;
  const offer = __ENV.OFFER_ID;
  const response = http.post(
    `${base}/api/v1/offers/${offer}/executions`,
    JSON.stringify({ quantity: 1 }),
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `k6-final-share-${__VU}`,
      },
    },
  );
  check(response, { 'succès unique ou conflit déterministe': (r) => r.status === 200 || r.status === 409 });
}
