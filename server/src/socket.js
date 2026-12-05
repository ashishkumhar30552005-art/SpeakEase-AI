import jwt from 'jsonwebtoken';

// Socket.IO: WebRTC signaling + chat + live captions. Rooms hold at most 2 people.
export function registerSocket(io) {
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      socket.user = token ? jwt.verify(token, process.env.JWT_SECRET || 'dev_secret') : null;
    } catch {
      socket.user = null; // guests are allowed
    }
    next();
  });

  io.on('connection', (socket) => {
    socket.on('join-room', ({ roomId, name } = {}, ack) => {
      if (!roomId) return ack?.({ ok: false, error: 'Room ID required' });
      const room = io.sockets.adapter.rooms.get(roomId);
      if (room && room.size >= 2) return ack?.({ ok: false, error: 'Room is full (max 2 people)' });

      const peers = [...(room || [])].map((id) => ({ id, name: io.sockets.sockets.get(id)?.data.name }));
      socket.join(roomId);
      socket.data.roomId = roomId;
      socket.data.name = (name || 'Guest').toString().slice(0, 40);
      socket.to(roomId).emit('peer-joined', { id: socket.id, name: socket.data.name });
      ack?.({ ok: true, peers });
    });

    socket.on('signal', ({ to, data }) => {
      if (to) io.to(to).emit('signal', { from: socket.id, data });
    });

    socket.on('chat', ({ text, speak } = {}) => {
      const { roomId, name } = socket.data;
      if (!roomId || !text) return;
      socket.to(roomId).emit('chat', { from: name, text: String(text).slice(0, 500), speak: !!speak, ts: Date.now() });
    });

    socket.on('caption', ({ text } = {}) => {
      const { roomId, name } = socket.data;
      if (!roomId || !text) return;
      socket.to(roomId).emit('caption', { from: name, text: String(text).slice(0, 500), ts: Date.now() });
    });

    const leave = () => {
      const { roomId } = socket.data;
      if (roomId) socket.to(roomId).emit('peer-left', { id: socket.id });
      socket.data.roomId = null;
    };
    socket.on('leave-room', () => { leave(); socket.rooms.forEach((r) => r !== socket.id && socket.leave(r)); });
    socket.on('disconnect', leave);
  });
}
