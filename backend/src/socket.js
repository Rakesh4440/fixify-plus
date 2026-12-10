import { Server } from 'socket.io';
import mongoose from 'mongoose';
import Conversation from './models/Conversation.js';
import { resolveUserFromToken } from './middleware/auth.js';
import { sendChatMessage } from './services/chat.js';

/**
 * Socket.io with JWT authentication.
 * Every socket must present a valid token in `auth.token`; it is then joined to
 * its own private room only. Chat messages use the authenticated user as sender.
 */
export function createSocketServer(httpServer, { origins }) {
  const io = new Server(httpServer, {
    cors: {
      origin: origins.length ? origins : true,
      methods: ['GET', 'POST'],
      credentials: true
    }
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const { user, error } = await resolveUserFromToken(token);
      if (error) return next(new Error(error.message));
      socket.data.user = user;
      next();
    } catch (err) {
      next(err);
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    socket.join(`user:${user.id}`);

    socket.on('chat:send', async (payload, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        const { conversationId, text } = payload || {};
        if (!mongoose.Types.ObjectId.isValid(conversationId)) return reply({ ok: false, error: 'Invalid conversation' });

        const conversation = await Conversation.findById(conversationId);
        if (!conversation || !conversation.participants.some((id) => String(id) === user.id)) {
          return reply({ ok: false, error: 'Not allowed' });
        }

        const message = await sendChatMessage({ io, conversation, sender: user, text });
        reply({ ok: true, message });
      } catch (error) {
        console.error('[socket] Failed to send chat message', error.message);
        reply({ ok: false, error: error.message || 'Failed to send' });
      }
    });

    socket.on('chat:typing', async ({ conversationId } = {}) => {
      if (!mongoose.Types.ObjectId.isValid(conversationId)) return;
      const conversation = await Conversation.findById(conversationId).select('participants').lean();
      if (!conversation || !conversation.participants.some((id) => String(id) === user.id)) return;
      const other = conversation.participants.find((id) => String(id) !== user.id);
      if (other) io.to(`user:${other}`).emit('chat:typing', { conversationId, userId: user.id });
    });
  });

  return io;
}
