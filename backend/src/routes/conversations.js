import express from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import Conversation from '../models/Conversation.js';
import Listing from '../models/Listing.js';
import Message from '../models/Message.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { sendChatMessage } from '../services/chat.js';

const router = express.Router();

const messageSchema = z.object({ text: z.string().trim().min(1, 'Message cannot be empty').max(2000) });

async function loadConversationFor(req, res) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    res.status(400).json({ message: 'Invalid conversation id' });
    return null;
  }
  const conversation = await Conversation.findById(req.params.id);
  if (!conversation) {
    res.status(404).json({ message: 'Conversation not found' });
    return null;
  }
  if (!conversation.participants.some((id) => String(id) === String(req.user.id))) {
    res.status(403).json({ message: 'You are not part of this conversation' });
    return null;
  }
  return conversation;
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const conversations = await Conversation.find({ participants: req.user.id })
      .populate('listingId', 'title photoPath')
      .populate('participants', 'name avatarUrl role')
      .sort({ lastMessageAt: -1 })
      .lean();

    const unread = await Message.aggregate([
      { $match: { receiverId: new mongoose.Types.ObjectId(req.user.id), readAt: null } },
      { $group: { _id: '$conversationId', count: { $sum: 1 } } }
    ]);
    const unreadMap = new Map(unread.map((u) => [String(u._id), u.count]));

    res.json({
      conversations: conversations.map((c) => ({ ...c, unreadCount: unreadMap.get(String(c._id)) || 0 }))
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { listingId } = req.body || {};
    if (!mongoose.Types.ObjectId.isValid(listingId)) return res.status(400).json({ message: 'Invalid listing id' });

    const listing = await Listing.findById(listingId);
    if (!listing) return res.status(404).json({ message: 'Listing not found' });
    if (String(listing.postedBy) === String(req.user.id)) {
      return res.status(400).json({ message: 'You cannot start a chat on your own listing' });
    }

    const participants = [String(req.user.id), String(listing.postedBy)].sort();

    let conversation = await Conversation.findOne({
      listingId,
      participants: { $all: participants, $size: 2 }
    });

    if (!conversation) {
      conversation = await Conversation.create({ listingId, participants });
    }

    res.status(201).json({ conversation });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/messages', requireAuth, async (req, res, next) => {
  try {
    const conversation = await loadConversationFor(req, res);
    if (!conversation) return;

    const messages = await Message.find({ conversationId: conversation._id }).sort({ createdAt: 1 }).limit(500);
    await Message.updateMany(
      { conversationId: conversation._id, receiverId: req.user.id, readAt: null },
      { readAt: new Date() }
    );
    res.json({ messages });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/messages', requireAuth, validate({ body: messageSchema }), async (req, res, next) => {
  try {
    const conversation = await loadConversationFor(req, res);
    if (!conversation) return;

    const message = await sendChatMessage({
      io: req.app.get('io'),
      conversation,
      sender: req.user,
      text: req.body.text
    });

    res.status(201).json({ message });
  } catch (err) {
    next(err);
  }
});

export default router;
