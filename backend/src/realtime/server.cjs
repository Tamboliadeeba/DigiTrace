const { Server } = require('socket.io');
const { randomUUID } = require('crypto');

// verify(token) returns { role: 'user'|'investigator', id, exp } or throws
function createRealtime(httpServer, { verify, origin, maxPerAccount = 5 }) {
  const io = new Server(httpServer, { cors: { origin }, maxHttpBufferSize: 1e4 });
  const counts = new Map();

  io.use((socket, next) => {
    try {
      const who = verify(socket.handshake.auth?.token);
      if (!['user', 'investigator'].includes(who?.role) || !who.id || !(who.exp * 1000 > Date.now())) throw new Error();
      if ((counts.get(`${who.role}:${who.id}`) || 0) >= maxPerAccount) return next(new Error('Too many connections'));
      socket.data.who = who;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const { role, id, exp } = socket.data.who;
    const key = `${role}:${id}`;
    counts.set(key, (counts.get(key) || 0) + 1);
    socket.join(role === 'investigator' ? [key, 'investigators'] : [key]); // clients cannot choose rooms
    const timer = setTimeout(() => socket.disconnect(true), Math.min(exp * 1000 - Date.now(), 2 ** 31 - 1));
    socket.on('disconnect', () => {
      clearTimeout(timer);
      const left = counts.get(key) - 1;
      if (left) counts.set(key, left); else counts.delete(key);
    });
  });

  // Call only AFTER the database commit. Send ids and statuses, never account data.
  const emit = (room, event, data) => {
    try {
      io.to(room).emit(event, { eventId: randomUUID(), at: new Date().toISOString(), data });
    } catch (error) {
      console.error(`Realtime publish failed (${event}):`, error);
    }
  };
  return {
    io,
    toUser: (id, event, data) => emit(`user:${id}`, event, data),
    toInvestigator: (id, event, data) => emit(`investigator:${id}`, event, data),
    toInvestigators: (event, data) => emit('investigators', event, data),
  };
}
module.exports = { createRealtime };
