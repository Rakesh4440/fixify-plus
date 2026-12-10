import Conversation from '../models/Conversation.js';
import Listing from '../models/Listing.js';
import Message from '../models/Message.js';
import { createNotification } from '../utils/notifications.js';

/**
 * Persists a chat message, updates the conversation preview, notifies the
 * receiver and pushes the message to both participants over Socket.io.
 * The sender always comes from the authenticated session, never the client payload.
 */
export async function sendChatMessage({ io, conversation, sender, text }) {
  const cleanText = String(text || '').trim().slice(0, 2000);
  if (!cleanText) throw Object.assign(new Error('Message cannot be empty'), { status: 400 });

  const receiverId = conversation.participants.find((id) => String(id) !== String(sender.id));
  if (!receiverId) throw Object.assign(new Error('Conversation has no receiver'), { status: 400 });

  const listing = await Listing.findById(conversation.listingId).select('title');

  const message = await Message.create({
    conversationId: conversation._id,
    listingId: conversation.listingId,
    senderId: sender.id,
    receiverId,
    text: cleanText
  });

  await Conversation.updateOne(
    { _id: conversation._id },
    { lastMessage: cleanText.slice(0, 140), lastMessageAt: new Date() }
  );

  await createNotification({
    userId: receiverId,
    senderId: sender.id,
    type: 'message',
    title: `New message from ${sender.name || 'someone'}`,
    message: `${sender.name || 'Someone'} sent you a message about ${listing?.title || 'your listing'}.`,
    link: `/dashboard/messages?c=${conversation._id}`
  });

  if (io) {
    io.to(`user:${receiverId}`).emit('message:new', message);
    io.to(`user:${sender.id}`).emit('message:new', message);
    io.to(`user:${receiverId}`).emit('notification:new');
  }

  return message;
}
