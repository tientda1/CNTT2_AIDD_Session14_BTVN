import test, {after, before} from 'node:test';
import assert from 'node:assert/strict';
import {startTestServer} from './server-harness.js';

let server;

before(async () => {
  server = await startTestServer();
});

after(async () => {
  await server.stop();
});

test('bug #7: saving 5 kg wash_dry charges 90,000 after 10% discount', async () => {
  const res = await fetch(server.baseUrl + '/api/orders', {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({
      customer: 'Chị Hạnh',
      phone: '0901000444',
      service: 'wash_dry',
      weight: 5,
    }),
  });
  assert.equal(res.status, 201);
  const saved = await res.json();
  assert.equal(saved.total, 90000);
});

test('bug #7: amounts below 5 kg are not discounted', async () => {
  const res = await fetch(server.baseUrl + '/api/orders', {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({
      customer: 'Khách lẻ',
      phone: '0912000111',
      service: 'wash_dry',
      weight: 4.9,
    }),
  });
  assert.equal(res.status, 201);
  const saved = await res.json();
  assert.equal(saved.total, 98000);
});
