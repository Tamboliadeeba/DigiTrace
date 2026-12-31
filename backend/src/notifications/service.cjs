const { MAX_ATTEMPTS, describe, afterFailure } = require('./events.cjs');

// Call with the SAME client and transaction as the business change. The unique key stops duplicates.
async function emitEvent(client, event) {
  describe(event);
  await client.query('INSERT INTO notification_events (event_key,payload) VALUES ($1,$2) ON CONFLICT DO NOTHING',
    [event.key, JSON.stringify(event)]);
}

// investigatorsFor(event) returns the ids allowed to see it. audit(entry) writes your audit log.
function createWorker({ pool, realtime, investigatorsFor, audit }) {
  async function expand(client, event) {
    const d = describe(event);
    const investigators = d.roles.includes('investigator') ? await investigatorsFor(event) : [];
    const recipients = [
      ...(d.roles.includes('user') && event.userId ? [['user', event.userId]] : []),
      ...investigators.map((id) => ['investigator', id]),
    ];
    for (const [role, id] of recipients) {
      await client.query(
        `INSERT INTO notifications (recipient_role,recipient_id,title,message,category,priority,resource_type,resource_id,event_key)
         SELECT $1::text,$2::text,$3,$4,$5::text,$6,$7,$8,$9 WHERE $10::boolean OR NOT EXISTS (SELECT 1 FROM notification_preferences
           WHERE recipient_role=$1 AND recipient_id=$2 AND category=$5 AND NOT enabled)
         ON CONFLICT (event_key,recipient_role,recipient_id) DO NOTHING`,
        [role, id, d.title, event.message, d.category, d.priority, d.resourceType, event.resourceId, event.key, d.mandatory]);
    }
  }

  async function processEvents() {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        `SELECT event_key, payload, attempts FROM notification_events WHERE processed_at IS NULL AND attempts < $1
         AND next_attempt_at <= now() ORDER BY created_at LIMIT 20 FOR UPDATE SKIP LOCKED`, [MAX_ATTEMPTS]);
      for (const row of rows) {
        await client.query('SAVEPOINT one');
        try {
          await expand(client, row.payload);
          await client.query('UPDATE notification_events SET processed_at=now() WHERE event_key=$1', [row.event_key]);
        } catch (error) {
          console.error('Notification event failed:', row.event_key, error);
          await client.query('ROLLBACK TO SAVEPOINT one');
          const { delaySeconds } = afterFailure(row.attempts + 1);
          await client.query(`UPDATE notification_events SET attempts=attempts+1,
            next_attempt_at=now() + $2 * interval '1 second' WHERE event_key=$1`, [row.event_key, delaySeconds]);
          if (row.attempts + 1 >= MAX_ATTEMPTS) await audit({ action: 'NOTIFICATION_EVENT_FAILED', eventKey: row.event_key });
        }
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  const send = (room, payload) => new Promise((resolve) => {
    realtime.io.to(room).timeout(5000).emit('notification:new', payload, (error, replies) => resolve(replies?.length > 0));
  });

  async function deliver() {
    const online = [...realtime.io.sockets.adapter.rooms.keys()].filter((r) => /^(user|investigator):/.test(r));
    if (!online.length) return; // offline recipients stay PENDING and read over REST
    const { rows } = await pool.query(
      `UPDATE notifications SET delivery_status='PROCESSING', attempts=attempts+1, last_attempt_at=now()
       WHERE id IN (SELECT id FROM notifications WHERE recipient_role || ':' || recipient_id = ANY($1)
         AND ((delivery_status='PENDING' AND next_attempt_at <= now())
           OR (delivery_status='PROCESSING' AND last_attempt_at < now() - interval '1 minute'))
         ORDER BY created_at LIMIT 50 FOR UPDATE SKIP LOCKED)
       RETURNING id, recipient_role, recipient_id, attempts`, [online]);
    await Promise.all(rows.map(async (n) => {
      const ok = await send(`${n.recipient_role}:${n.recipient_id}`,
        { eventId: String(n.id), at: new Date().toISOString(), data: { notificationId: n.id } });
      const next = ok ? { status: 'DELIVERED', delaySeconds: 0 } : afterFailure(n.attempts);
      await pool.query(`UPDATE notifications SET delivery_status=$2, next_attempt_at=now() + $3 * interval '1 second'
        WHERE id=$1 AND delivery_status <> 'DELIVERED'`, [n.id, next.status, next.delaySeconds]);
      if (next.status === 'FAILED') await audit({ action: 'NOTIFICATION_DELIVERY_FAILED', notificationId: n.id });
    }));
  }

  return function start(intervalMs = 2000) {
    let running = false;
    const timer = setInterval(async () => {
      if (running) return;
      running = true;
      try { await processEvents(); await deliver(); } catch (error) { console.error('Notification worker:', error); }
      running = false;
    }, intervalMs);
    return () => clearInterval(timer);
  };
}
module.exports = { emitEvent, createWorker };
