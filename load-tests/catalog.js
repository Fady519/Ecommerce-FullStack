// k6 load test for the public catalog (what most visitors hit): home numbers, categories, catalog pages,
// search and product pages. It never logs in or places orders.
//
// Run it against a LOCAL API, not the live site: the API allows 300 requests per minute per IP, so one
// machine would mostly measure the rate limiter. Start the API with the limit raised:
//   set RateLimiting__GlobalPermitPerMinute=1000000   (PowerShell: $env:RateLimiting__GlobalPermitPerMinute=1000000)
//   dotnet run --project E-Commerce.Web -c Release
// then:
//   k6 run load-tests/catalog.js                       (default http://localhost:5163)
//   k6 run -e API=https://your-host load-tests/catalog.js
import http from 'k6/http';
import { check, group, sleep } from 'k6';

const API = (__ENV.API || 'http://localhost:5163').replace(/\/$/, '');

export const options = {
  scenarios: {
    shoppers: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 25 },   // warm up
        { duration: '1m', target: 50 },    // 50 shoppers browsing at the same time
        { duration: '30s', target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],                 // fewer than 1% errors
    http_req_duration: ['p(95)<500', 'p(99)<1000'], // 95% of requests under half a second
  },
};

const json = (res) => { try { return res.json(); } catch { return null; } };

export function setup() {
  const types = json(http.get(`${API}/api/products/types`)) || [];
  return { typeIds: types.map((t) => t.id) };
}

export default function ({ typeIds }) {
  group('home', () => {
    const responses = http.batch([
      ['GET', `${API}/api/products/stats`],
      ['GET', `${API}/api/products/types`],
      ['GET', `${API}/api/products?pageSize=12&sort=Newest`],
    ]);
    responses.forEach((r) => check(r, { 'home 200': (x) => x.status === 200 }));
  });
  sleep(1);

  let products = [];
  group('category page + infinite scroll', () => {
    const typeId = typeIds[Math.floor(Math.random() * typeIds.length)];
    for (let page = 1; page <= 2; page++) {
      const res = http.get(`${API}/api/products?typeId=${typeId}&pageSize=24&pageIndex=${page}&sort=Newest`);
      check(res, { 'catalog 200': (r) => r.status === 200 });
      products = products.concat(json(res)?.data || []);
    }
  });
  sleep(1);

  group('search', () => {
    const term = ['phone', 'apple', 'watch', 'perfume', 'shoe'][Math.floor(Math.random() * 5)];
    check(http.get(`${API}/api/products?search=${term}&pageSize=6`), { 'search 200': (r) => r.status === 200 });
  });
  sleep(1);

  if (products.length) {
    group('product page', () => {
      const p = products[Math.floor(Math.random() * products.length)];
      check(http.get(`${API}/api/products/${p.id}`), { 'product 200': (r) => r.status === 200 });
      check(http.get(`${API}/api/products/${p.id}/reviews`), { 'reviews 200': (r) => r.status === 200 });
    });
  }
  sleep(2);
}
