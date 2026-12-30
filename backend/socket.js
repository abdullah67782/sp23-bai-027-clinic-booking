const { Server } = require('socket.io');
const { getUserFromCookie } = require('./middleware/auth');

let io;

function setupSocket(server) {
  io = new Server(server);

  // same session cookie as the REST API; no cookie, no socket
  io.use(async (socket, next) => {
    try {
      const user = await getUserFromCookie(socket.handshake.headers.cookie);
      if (!user) return next(new Error('UNAUTHENTICATED'));
      socket.data.user = user;
      next();
    } catch (err) {
      next(err);
    }
  });

  // rooms are picked by the server, the client cannot ask to join any room
  io.on('connection', socket => {
    const user = socket.data.user;
    socket.join('user:' + user.id);
    socket.join('availability');
    if (user.role === 'staff' || user.role === 'admin') socket.join('staff');
  });
}

function appointmentEvent(name, appt) {
  if (!io) return;
  io.to('user:' + appt.studentId).to('staff').emit(name, {
    appointmentId: appt.id,
    slotId: appt.slotId,
    status: appt.status,
    updatedAt: appt.updatedAt,
  });
}

function slotEvent(name, payload) {
  if (io) io.to('availability').emit(name, payload);
}

async function kickSession(userId, sid) {
  if (!io) return;
  const sockets = await io.in('user:' + userId).fetchSockets();
  sockets.filter(s => s.data.user.sid === sid).forEach(s => s.disconnect(true));
}

module.exports = { setupSocket, appointmentEvent, slotEvent, kickSession };
