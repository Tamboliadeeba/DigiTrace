// TEST_DATABASE_URL=postgres://... node --test backend/support/support.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const express = require('express');
const { Pool } = require('pg');
const supportRouter = require('./routes');

test('ticket lifecycle and access control', async () => {
  assert.ok(process.env.TEST_DATABASE_URL, 'Set TEST_DATABASE_URL to a test database');
  const pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL });
  await pool.query(fs.readFileSync(`${__dirname}/schema.sql`, 'utf8'));
  // Header-based login exists only in this test.
  const requireAuth = (req, res, next) => { req.user = { id: req.get('x-id'), role: req.get('x-role') }; next(); };
  const server = express().use('/api/support', supportRouter({ pool, requireAuth })).listen(0);
  const call = async (id, role, method, path, body) => {
    const r = await fetch(`http://127.0.0.1:${server.address().port}/api/support${path}`, {
      method, body: body && JSON.stringify(body),
      headers: { 'content-type': 'application/json', 'x-id': id, 'x-role': role },
    });
    return { status: r.status, data: await r.json() };
  };
  let ticketId;
  try {
    const made = await call('alice', 'USER', 'POST', '/tickets', { subject: 'Help', description: 'Broken' });
    assert.equal(made.status, 201);
    ticketId = made.data.id;
    const stored = await pool.query('SELECT user_id FROM support_tickets WHERE id=$1', [ticketId]);
    assert.equal(stored.rows[0].user_id, 'alice');
    const path = `/tickets/${ticketId}`;
    assert.equal((await call('sam', 'SUPPORT', 'GET', path)).status, 200);
    assert.equal((await call('sam', 'SUPPORT', 'PATCH', path, { response: 'Fixed', status: 'RESOLVED' })).status, 200);
    const seen = await call('alice', 'USER', 'GET', path);
    assert.equal(seen.data.responses[0].message, 'Fixed');
    assert.equal(seen.data.status, 'RESOLVED');
    assert.equal((await call('bob', 'USER', 'GET', path)).status, 404);
    assert.equal((await call('bob', 'USER', 'GET', '/tickets')).status, 403);
    assert.equal((await call('bob', 'USER', 'PATCH', path, { status: 'CLOSED' })).status, 403);
  } finally {
    if (ticketId) await pool.query('DELETE FROM support_tickets WHERE id=$1', [ticketId]);
    server.close();
    await pool.end();
  }
});
