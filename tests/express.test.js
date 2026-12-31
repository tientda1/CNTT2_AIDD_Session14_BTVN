import test, {after, before} from 'node:test';
import assert from 'node:assert/strict';
import {startTestServer} from './server-harness.js';

let server;

function localDate(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

async function createOrder(payload) {
  const res = await fetch(server.baseUrl + '/api/orders', {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify(payload),
  });
  assert.equal(res.status, 201);
  return res.json();
}

before(async () => {
  server = await startTestServer();
});

after(async () => {
  await server.stop();
});

test('express: 3 kg wash_dry express costs 78,000 and is due today', async () => {
  const saved = await createOrder({
    customer: 'Khách gấp 3kg',
    phone: '0911000001',
    service: 'wash_dry',
    weight: 3,
    express: true,
  });
  assert.equal(saved.total, 78000);
  assert.equal(saved.express, true);
  assert.equal(saved.pickupDate, localDate(0));
});

test('express: 5 kg wash_dry express costs 117,000 (discount then surcharge)', async () => {
  const saved = await createOrder({
    customer: 'Khách gấp 5kg',
    phone: '0911000002',
    service: 'wash_dry',
    weight: 5,
    express: true,
  });
  assert.equal(saved.total, 117000);
  assert.equal(saved.express, true);
  assert.equal(saved.pickupDate, localDate(0));
});

test('express: omitted flag means false, normal pickup is 2 days later', async () => {
  const saved = await createOrder({
    customer: 'Khách thường',
    phone: '0911000003',
    service: 'wash_dry',
    weight: 5,
  });
  assert.equal(saved.total, 90000);
  assert.equal(saved.express, false);
  assert.equal(saved.pickupDate, localDate(2));
});

test('express: GET /api/orders includes the express field', async () => {
  const expressOrder = await createOrder({
    customer: 'Khách GET gấp',
    phone: '0911000004',
    service: 'wash',
    weight: 2,
    express: true,
  });
  const normalOrder = await createOrder({
    customer: 'Khách GET thường',
    phone: '0911000005',
    service: 'wash',
    weight: 2,
    express: false,
  });
  const res = await fetch(server.baseUrl + '/api/orders');
  assert.equal(res.status, 200);
  const orders = await res.json();
  assert.ok(orders.every((o) => typeof o.express === 'boolean'));
  assert.equal(orders.find((o) => o.id === expressOrder.id).express, true);
  assert.equal(orders.find((o) => o.id === normalOrder.id).express, false);
});
