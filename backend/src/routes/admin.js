import express from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import Booking from '../models/Booking.js';
import Listing from '../models/Listing.js';
import Report from '../models/Report.js';
import User, { ROLES } from '../models/User.js';
import { authorize, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { containsRegex } from '../utils/regex.js';
import { createNotification } from '../utils/notifications.js';

const router = express.Router();

// Every admin route requires a signed-in admin.
router.use(requireAuth, authorize(ROLES.ADMIN));

const idParam = z.object({
  id: z.string().refine((id) => mongoose.Types.ObjectId.isValid(id), 'Invalid id')
});

const updateUserSchema = z.object({
  role: z.enum(Object.values(ROLES)).optional(),
  isActive: z.boolean().optional()
});

router.get('/stats', async (_req, res, next) => {
  try {
    const since = new Date(Date.now() - 13 * 24 * 60 * 60 * 1000);
    since.setUTCHours(0, 0, 0, 0); // UTC, to match $dateToString below

    const [users, listings, bookings, openReports, usersByRole, listingsByType, bookingsByStatus, signups, topCategories, reviewsAgg] =
      await Promise.all([
        User.countDocuments(),
        Listing.countDocuments(),
        Booking.countDocuments(),
        Report.countDocuments({ status: 'open' }),
        User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
        Listing.aggregate([{ $group: { _id: '$type', count: { $sum: 1 } } }]),
        Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
        User.aggregate([
          { $match: { createdAt: { $gte: since } } },
          { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
          { $sort: { _id: 1 } }
        ]),
        Listing.aggregate([
          { $group: { _id: { $toLower: '$category' }, count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 6 }
        ]),
        Listing.aggregate([
          { $project: { reviewCount: { $size: { $ifNull: ['$reviews', []] } } } },
          { $group: { _id: null, total: { $sum: '$reviewCount' } } }
        ])
      ]);

    const toMap = (rows) => Object.fromEntries(rows.map((row) => [row._id || 'unknown', row.count]));

    // Fill missing days so the chart has a continuous 14-day axis
    const signupMap = toMap(signups);
    const signupSeries = Array.from({ length: 14 }).map((_, index) => {
      const day = new Date(since.getTime() + index * 24 * 60 * 60 * 1000);
      const key = day.toISOString().slice(0, 10);
      return { date: key, count: signupMap[key] || 0 };
    });

    res.json({
      totals: {
        users,
        listings,
        bookings,
        reviews: reviewsAgg[0]?.total || 0,
        openReports,
        reports: openReports
      },
      usersByRole: toMap(usersByRole),
      listingsByType: toMap(listingsByType),
      bookingsByStatus: toMap(bookingsByStatus),
      signups: signupSeries,
      topCategories: topCategories.map((row) => ({ name: row._id, count: row.count }))
    });
  } catch (err) {
    next(err);
  }
});

/* ---------------- Users ---------------- */
router.get('/users', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.q) {
      const rx = containsRegex(req.query.q);
      filter.$or = [{ name: rx }, { email: rx }];
    }
    if (req.query.role && Object.values(ROLES).includes(req.query.role)) filter.role = req.query.role;

    const users = await User.find(filter)
      .sort({ createdAt: -1 })
      .limit(200)
      .select('name email phone role isActive avatarUrl lastLoginAt createdAt googleId');
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id', validate({ params: idParam, body: updateUserSchema }), async (req, res, next) => {
  try {
    if (String(req.params.id) === String(req.user.id)) {
      return res.status(400).json({ message: 'You cannot change your own role or status' });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const { role, isActive } = req.body;
    if (role !== undefined) user.role = role;
    if (isActive !== undefined) {
      user.isActive = isActive;
      // Suspending revokes all existing sessions immediately.
      if (!isActive) user.tokenVersion = (user.tokenVersion || 0) + 1;
    }
    await user.save();

    if (role !== undefined) {
      await createNotification({
        userId: user._id,
        senderId: req.user.id,
        type: 'system',
        title: 'Your account role changed',
        message: `An admin updated your role to "${role}".`,
        link: '/profile'
      });
    }

    res.json({ user: user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

router.delete('/users/:id', validate({ params: idParam }), async (req, res, next) => {
  try {
    if (String(req.params.id) === String(req.user.id)) {
      return res.status(400).json({ message: 'You cannot delete your own account here' });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const listingIds = await Listing.find({ postedBy: user._id }).distinct('_id');
    await Promise.all([
      Listing.deleteMany({ postedBy: user._id }),
      User.updateMany({ favorites: { $in: listingIds } }, { $pull: { favorites: { $in: listingIds } } }),
      Booking.deleteMany({ $or: [{ userId: user._id }, { providerId: user._id }] }),
      user.deleteOne()
    ]);

    res.json({ success: true, removedListings: listingIds.length });
  } catch (err) {
    next(err);
  }
});

/* ---------------- Listings ---------------- */
router.get('/listings', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.q) filter.title = containsRegex(req.query.q);
    const listings = await Listing.find(filter)
      .sort({ reportsCount: -1, createdAt: -1 })
      .limit(200)
      .populate('postedBy', 'name email role')
      .populate('reviews.user', 'name');
    res.json({ listings });
  } catch (err) {
    next(err);
  }
});

router.patch('/listings/:id/verify', validate({ params: idParam }), async (req, res, next) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ message: 'Listing not found' });

    listing.isVerified = req.body?.isVerified === undefined ? !listing.isVerified : Boolean(req.body.isVerified);
    await listing.save();

    if (listing.isVerified) {
      await createNotification({
        userId: listing.postedBy,
        senderId: req.user.id,
        type: 'system',
        title: 'Listing verified',
        message: `"${listing.title}" now shows a verified badge.`,
        link: `/listing/${listing._id}`
      });
    }

    res.json({ listing });
  } catch (err) {
    next(err);
  }
});

router.delete('/listings/:id', validate({ params: idParam }), async (req, res, next) => {
  try {
    const listing = await Listing.findByIdAndDelete(req.params.id);
    if (!listing) return res.status(404).json({ message: 'Listing not found' });
    await User.updateMany({ favorites: listing._id }, { $pull: { favorites: listing._id } });

    await createNotification({
      userId: listing.postedBy,
      senderId: req.user.id,
      type: 'system',
      title: 'Listing removed',
      message: `"${listing.title}" was removed by a moderator.`,
      link: '/dashboard/listings'
    });

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

/* ---------------- Reviews & reports ---------------- */
router.patch('/reviews/:listingId/:reviewId', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.listingId)) return res.status(400).json({ message: 'Invalid listing id' });
    const listing = await Listing.findById(req.params.listingId);
    if (!listing) return res.status(404).json({ message: 'Listing not found' });

    const review = listing.reviews.id(req.params.reviewId);
    if (!review) return res.status(404).json({ message: 'Review not found' });

    review.isHidden = Boolean(req.body?.isHidden);
    await listing.save();

    res.json({ review });
  } catch (err) {
    next(err);
  }
});

router.get('/reports', async (req, res, next) => {
  try {
    const filter = {};
    if (['open', 'reviewed', 'dismissed'].includes(req.query.status)) filter.status = req.query.status;
    const reports = await Report.find(filter)
      .populate('reporterId', 'name email')
      .populate('listingId', 'title postedBy')
      .sort({ status: 1, createdAt: -1 })
      .limit(200);
    res.json({ reports });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/reports/:id',
  validate({ params: idParam, body: z.object({ status: z.enum(['open', 'reviewed', 'dismissed']).default('reviewed') }) }),
  async (req, res, next) => {
    try {
      const report = await Report.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
      if (!report) return res.status(404).json({ message: 'Report not found' });
      res.json({ report });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
