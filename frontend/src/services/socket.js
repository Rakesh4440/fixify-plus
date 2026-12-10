import { io } from 'socket.io-client';
import { API_ORIGIN } from './api.js';

let socket = null;
let currentToken = null;

/** One authenticated Socket.io connection shared by the whole app. */
export function getSocket(token) {
  if (!token || !API_ORIGIN) return null;
  if (socket && currentToken === token) return socket;

  socket?.disconnect();
  currentToken = token;
  socket = io(API_ORIGIN, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 10
  });
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
  currentToken = null;
}
