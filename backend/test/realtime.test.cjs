const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const { io } = require('socket.io-client');
const { createRealtime } = require('../src/realtime/server.cjs');

const exp = Math.floor(Date.now() / 1000) + 60;
const tokens = { u1: { role: 'user', id: 'U1', exp }, i1: { role: 'investigator', id: 'I1', exp }, old: { role: 'user', id: 'U2', exp: 1 } };

test('auth, room separation and connection limit', async (t) => {
  const server = http.createServer();
  const rt = createRealtime(server, { verify: (k) => tokens[k], origin: '*', maxPerAccount: 1 });
  await new Promise((r) => server.listen(0, r));
  const clients = [];
  t.after(() => { clients.forEach((c) => c.close()); rt.io.close(); });
  const connect = (token) => new Promise((resolve) => {
    const c = io(`http://localhost:${server.address().port}`, { auth: { token }, reconnection: false, forceNew: true });
    clients.push(c);
    c.on('connect', () => resolve({ c }));
    c.on('connect_error', (e) => resolve({ c, error: e.message }));
  });

  assert.equal((await connect('bad')).error, 'Unauthorized');
  assert.equal((await connect('old')).error, 'Unauthorized');
  const user = await connect('u1');
  const inv = await connect('i1');
  assert.equal((await connect('u1')).error, 'Too many connections');

  let leaked = false;
  user.c.on('alert:new', () => { leaked = true; });
  const got = new Promise((r) => inv.c.on('alert:new', r));
  rt.toInvestigators('alert:new', { alertId: 1 });
  assert.equal((await got).data.alertId, 1);
  const own = new Promise((r) => user.c.on('notification:new', r));
  rt.toUser('U1', 'notification:new', { notificationId: 'N1' });
  await own;
  assert.equal(leaked, false);
});
