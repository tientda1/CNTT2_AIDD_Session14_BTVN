import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {startTestServer} from './server-harness.js';

function createLegacyDatabase(dbPath) {
  const db = new DatabaseSync(dbPath);
  db.exec(`CREATE TABLE orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer TEXT, phone TEXT, service TEXT, weight REAL, total INTEGER,
    status TEXT, received_date TEXT, pickup_date TEXT, delivered_date TEXT
  )`);
  db.prepare('INSERT INTO orders (customer,phone,service,weight,total,status,received_date,pickup_date,delivered_date) VALUES (?,?,?,?,?,?,?,?,?)')
    .run('Chị Hạnh', '0901000444', 'wash_dry', 5, 100000, 'received', '2026-12-30', '2027-01-01', null);
  db.close();
}

test('migration: legacy rows keep their price and are not marked express', async () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'laundry-migration-'));
  const dbPath = join(tempDir, 'legacy.db');
  createLegacyDatabase(dbPath);
  const server = await startTestServer({dbPath});
  try {
    const res = await fetch(server.baseUrl + '/api/orders');
    assert.equal(res.status, 200);
    const orders = await res.json();
    assert.equal(orders.length, 1);
    assert.equal(orders[0].customer, 'Chị Hạnh');
    assert.equal(orders[0].weight, 5);
    assert.equal(orders[0].total, 100000);
    assert.equal(orders[0].express, false);
    assert.equal(orders[0].pickupDate, '2027-01-01');

    const db = new DatabaseSync(dbPath);
    const columns = db.prepare('PRAGMA table_info(orders)').all();
    assert.ok(columns.some((column) => column.name === 'express'));
    const legacyRow = db.prepare('SELECT * FROM orders WHERE id = 1').get();
    assert.equal(legacyRow.total, 100000);
    assert.equal(legacyRow.express, 0);
    db.close();

    const created = await fetch(server.baseUrl + '/api/orders', {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({
        customer: 'Khách mới',
        phone: '0912000000',
        service: 'wash_dry',
        weight: 3,
        express: true,
      }),
    });
    assert.equal(created.status, 201);
    const saved = await created.json();
    assert.equal(saved.total, 78000);
    assert.equal(saved.express, true);
  } finally {
    await server.stop();
    rmSync(tempDir, {recursive: true, force: true});
  }
});
