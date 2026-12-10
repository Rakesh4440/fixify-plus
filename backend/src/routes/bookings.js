import express from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import Booking from '../models/Booking.js';
import Listing from '../models/Listing.js';
import { ROLES } from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createNotification } from '../utils/notifications.js';
import { sendEmail } from '../utils/mailer.js';

const router = express.Router();

const createSchema = z.object({
  listingId: z.string().refine((id) => mongoose.Types.ObjectId.isValid(id), 'Invalid listing id'),
  date: z.coerce
    .date({ message: 'Choose a valid date and time' })
    .refine((d) => d.getTime() > Date.now() - 5 * 60 * 1000, 'Booking date must be in the future'),
  notes: z.string().trim().max(500).optional().default('')
});

const statusSchema = z.object({
  status: z.enum(['pending', 'accepted', 'rejected', 'completed', 'cancelled']).optional(),
  paymentStatus: z.enum(['unpaid', 'pending', 'paid', 'refunded']).optional()
});

/**
 * Who may move a booking from one status to another.
 *  provider: accept / reject a pending request, complete or cancel an accepted one
 *  customer: cancel while it is still pending or accepted
 *  admin:    anything
 */
const TRANSITIONS = {
  provider: {
    pending: ['accepted', 'rejected'],
    accepted: ['completed', 'cancelled']
  },
  customer: {
    pending: ['cancelled'],
    accepted: ['cancelled']
  }
};

router.post('/', requireAuth, validate({ body: createSchema }), async (req, res, next) => {
  try {
    const { listingId, date, notes } = req.body;
    const listing = await Listing.findById(listingId).populate('postedBy', 'email name');
    if (!listing) return res.status(404).json({ message: 'Listing not found' });

    if (String(listing.postedBy._id) === String(req.user.id)) {
      return res.status(400).json({ message: 'You cannot book your own listing' });
    }

    const duplicate = await Booking.exists({
      userId: req.user.id,
      listingId,
      status: 'pending'
    });
    if (duplicate) {
      return res.status(409).json({ message: 'You already have a pending request for this listing' });
    }

    const booking = await Booking.create({
      userId: req.user.id,
      providerId: listing.postedBy._id,
      listingId,
      date,
      notes,
      paymentStatus: 'pending'
    });

    await createNotification({
      userId: listing.postedBy._id,
      senderId: req.user.id,
      type: 'booking',
      title: 'New booking request',
      message: `${req.user.name || 'A customer'} requested "${listing.title}" for ${date.toLocaleString('en-IN')}.`,
      link: '/dashboard/bookings'
    });

    req.app.get('io')?.to(`user:${listing.postedBy._id}`).emit('notification:new');

    sendEmail({
      to: listing.postedBy.email,
      subject: 'New Fixify+ booking request',
      text: `You received a new booking request for "${listing.title}" on ${date.toLocaleString('en-IN')}.`
    }).catch(() => {});

    res.status(201).json({ booking });
  } catch (err) {
    next(err);
  }
});

router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const bookings = await Booking.find({
      $or: [{ userId: req.user.id }, { providerId: req.user.id }]
    })
      .populate('listingId', 'title category city area contactNumber photoPath price type')
      .populate('userId', 'name email phone avatarUrl')
      .populate('providerId', 'name email phone avatarUrl')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      bookings: bookings.map((booking) => ({
        ...booking,
        perspective: String(booking.providerId?._id) === String(req.user.id) ? 'provider' : 'customer'
      }))
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', requireAuth, validate({ body: statusSchema }), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid booking id' });

    const booking = await Booking.findById(req.params.id)
      .populate('listingId', 'title')
      .populate('userId', 'email name')
      .populate('providerId', 'email name');

    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    const isAdmin = req.user.role === ROLES.ADMIN;
    const isProvider = String(booking.providerId?._id) === String(req.user.id);
    const isCustomer = String(booking.userId?._id) === String(req.user.id);

    if (!isAdmin && !isProvider && !isCustomer) {
      return res.status(403).json({ message: 'Not allowed to update this booking' });
    }

    const { status, paymentStatus } = req.body;
    if (!status && !paymentStatus) return res.status(400).json({ message: 'Nothing to update' });

    if (status && status !== booking.status && !isAdmin) {
      const actor = isProvider ? 'provider' : 'customer';
      const allowed = TRANSITIONS[actor][booking.status] || [];
      if (!allowed.includes(status)) {
        return res.status(403).json({
          message: `As the ${actor} you cannot change a ${booking.status} booking to ${status}`,
          code: 'INVALID_TRANSITION'
        });
      }
    }

    if (paymentStatus && !isAdmin && !isProvider) {
      return res.status(403).json({ message: 'Only the provider can update the payment status' });
    }

    if (status) booking.status = status;
    if (paymentStatus) booking.paymentStatus = paymentStatus;
    await booking.save();

    // Notify the other party
    const notifyUser = isCustomer ? booking.providerId : booking.userId;
    await createNotification({
      userId: notifyUser._id,
      senderId: req.user.id,
      type: 'booking',
      title: 'Booking updated',
      message: `Booking for "${booking.listingId?.title || 'a listing'}" is now ${booking.status}.`,
      link: '/dashboard/bookings'
    });
    req.app.get('io')?.to(`user:${notifyUser._id}`).emit('notification:new');

    sendEmail({
      to: notifyUser.email,
      subject: 'Your Fixify+ booking was updated',
      text: `Booking for "${booking.listingId?.title}" is now ${booking.status}. Payment: ${booking.paymentStatus}.`
    }).catch(() => {});

    res.json({ booking });
  } catch (err) {
    next(err);
  }
});

router.get('/listing/:listingId', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.listingId)) return res.status(400).json({ message: 'Invalid listing id' });
    const listing = await Listing.findById(req.params.listingId);
    if (!listing) return res.status(404).json({ message: 'Listing not found' });

    if (req.user.role !== ROLES.ADMIN && String(listing.postedBy) !== String(req.user.id)) {
      return res.status(403).json({ message: 'Not allowed to view these bookings' });
    }

    const bookings = await Booking.find({ listingId: req.params.listingId })
      .populate('userId', 'name email')
      .sort({ createdAt: -1 });

    res.json({ bookings });
  } catch (err) {
    next(err);
  }
});

export default router;
