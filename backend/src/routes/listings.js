import express from 'express';
import multer from 'multer';
import pkg from 'multer-storage-cloudinary';
import mongoose from 'mongoose';
import { z } from 'zod';
import cloudinary from '../config/cloudinary.js';
import Listing from '../models/Listing.js';
import User, { LISTING_ROLES, ROLES } from '../models/User.js';
import Report from '../models/Report.js';
import { authorize, optionalAuth, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { containsRegex, escapeRegex } from '../utils/regex.js';
import { createNotification } from '../utils/notifications.js';

const { CloudinaryStorage } = pkg;
const router = express.Router();

const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'fixify',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp']
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/^image\/(jpe?g|png|webp)$/.test(file.mimetype)) return cb(null, true);
    const err = new Error('Only JPG, PNG or WEBP images are allowed');
    err.status = 400;
    return cb(err);
  }
});

/* ---------------- Helpers ---------------- */
const emptyToUndefined = (value) => (value === '' || value === null || value === 'null' || value === 'undefined' ? undefined : value);
const optionalNumber = (schema) => z.preprocess(emptyToUndefined, schema.optional());
const optionalText = (max) => z.preprocess(emptyToUndefined, z.string().trim().max(max).optional());
const booleanish = z.preprocess((value) => {
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  return undefined;
}, z.boolean().optional());

const listingFields = {
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
  category: z.string().trim().min(2, 'Category is required').max(60),
  type: z.enum(['service', 'rental'], { message: 'Type must be service or rental' }),
  contactNumber: z
    .string()
    .trim()
    .transform((value) => value.replace(/[\s-]/g, ''))
    .refine((value) => /^\+?\d{10,15}$/.test(value), 'Enter a valid contact number'),
  description: optionalText(2000),
  location: optionalText(200),
  state: optionalText(60),
  city: optionalText(60),
  area: optionalText(80),
  pincode: optionalText(10),
  latitude: optionalNumber(z.coerce.number().min(-90).max(90)),
  longitude: optionalNumber(z.coerce.number().min(-180).max(180)),
  price: optionalNumber(z.coerce.number().min(0).max(10_000_000)),
  serviceType: optionalText(60),
  availability: optionalText(120),
  rentalDurationUnit: z.preprocess(emptyToUndefined, z.enum(['hour', 'day', 'week', 'month']).optional()),
  itemCondition: optionalText(60),
  isCommunityPosted: booleanish,
  isVerified: booleanish // admin only — stripped for everyone else
};

const createListingSchema = z.object(listingFields);
const updateListingSchema = z.object(listingFields).partial();

const listQuerySchema = z.object({
  q: optionalText(100),
  type: z.preprocess(emptyToUndefined, z.enum(['service', 'rental']).optional()),
  category: optionalText(60),
  city: optionalText(60),
  area: optionalText(80),
  pincode: optionalText(10),
  minPrice: optionalNumber(z.coerce.number().min(0)),
  maxPrice: optionalNumber(z.coerce.number().min(0)),
  verified: booleanish,
  sort: z.preprocess(emptyToUndefined, z.enum(['newest', 'price_asc', 'price_desc', 'popular', 'rating']).optional()),
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(500).optional()),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(50).optional()),
  nearLat: optionalNumber(z.coerce.number().min(-90).max(90)),
  nearLng: optionalNumber(z.coerce.number().min(-180).max(180))
});

const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, 'Rating must be 1–5').max(5, 'Rating must be 1–5'),
  comment: z.string().trim().max(1000).optional().default('')
});

const reportSchema = z.object({
  reason: z.string().trim().min(3, 'Please give a short reason').max(120),
  details: z.string().trim().max(1000).optional().default('')
});

function toGeoPayload(body = {}) {
  const latitude = body.latitude;
  const longitude = body.longitude;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return {};
  }
  return {
    latitude,
    longitude,
    coordinates: { type: 'Point', coordinates: [longitude, latitude] }
  };
}

function distanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (value) => (value * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

async function loadOwnedListing(listingId, user) {
  if (!isValidId(listingId)) return { error: { status: 400, message: 'Invalid listing id' } };
  const listing = await Listing.findById(listingId);
  if (!listing) return { error: { status: 404, message: 'Listing not found' } };
  if (user.role !== ROLES.ADMIN && String(listing.postedBy) !== String(user.id)) {
    return { error: { status: 403, message: 'Only the owner or an admin can modify this listing' } };
  }
  return { listing };
}

const ratingStages = [
  {
    $addFields: {
      _visibleReviews: {
        $filter: { input: { $ifNull: ['$reviews', []] }, as: 'r', cond: { $ne: ['$$r.isHidden', true] } }
      }
    }
  },
  {
    $addFields: {
      avgRating: { $round: [{ $ifNull: [{ $avg: '$_visibleReviews.rating' }, 0] }, 1] },
      reviewCount: { $size: '$_visibleReviews' }
    }
  },
  { $project: { _visibleReviews: 0, reviews: 0, aiSummary: 0, endorsements: 0, photoPublicId: 0 } }
];

const sortStages = {
  newest: { createdAt: -1 },
  price_asc: { price: 1, createdAt: -1 },
  price_desc: { price: -1, createdAt: -1 },
  popular: { viewsCount: -1, favoritesCount: -1, createdAt: -1 },
  rating: { avgRating: -1, reviewCount: -1, createdAt: -1 }
};

export function buildListingFilter(query = {}) {
  const filter = {};
  if (query.type) filter.type = query.type;
  if (query.category) filter.category = containsRegex(query.category);
  if (query.city) filter.city = containsRegex(query.city);
  if (query.area) filter.area = containsRegex(query.area);
  if (query.pincode) filter.pincode = String(query.pincode);
  if (query.verified) filter.isVerified = true;
  if (query.minPrice != null || query.maxPrice != null) {
    filter.price = {};
    if (query.minPrice != null) filter.price.$gte = query.minPrice;
    if (query.maxPrice != null) filter.price.$lte = query.maxPrice;
  }
  if (query.q) {
    const rx = containsRegex(query.q);
    filter.$or = [{ title: rx }, { category: rx }, { description: rx }, { area: rx }, { city: rx }, { serviceType: rx }];
  }
  return filter;
}

async function attachProviders(items) {
  const ids = [...new Set(items.map((item) => String(item.postedBy)).filter(Boolean))];
  if (!ids.length) return items;
  const users = await User.find({ _id: { $in: ids } }).select('name avatarUrl role').lean();
  const byId = new Map(users.map((u) => [String(u._id), { _id: u._id, name: u.name, avatarUrl: u.avatarUrl, role: u.role }]));
  return items.map((item) => ({ ...item, provider: byId.get(String(item.postedBy)) || null }));
}

async function attachFavorites(items, userId) {
  if (!userId) return items;
  const currentUser = await User.findById(userId).select('favorites').lean();
  const favorites = new Set((currentUser?.favorites || []).map((id) => String(id)));
  return items.map((item) => ({ ...item, isFavorite: favorites.has(String(item._id)) }));
}

/** Shared listing search used by the listings API and the AI assistant. */
export async function searchListings(query = {}, { userId } = {}) {
  const page = query.page || 1;
  const limit = query.limit || 12;
  const filter = buildListingFilter(query);
  const hasNear = Number.isFinite(query.nearLat) && Number.isFinite(query.nearLng);

  let items;
  let total;

  if (hasNear) {
    const candidates = await Listing.aggregate([{ $match: filter }, { $sort: { createdAt: -1 } }, { $limit: 1000 }, ...ratingStages]);
    const withDistance = candidates
      .map((item) =>
        Number.isFinite(item.latitude) && Number.isFinite(item.longitude)
          ? { ...item, distanceKm: distanceKm(query.nearLat, query.nearLng, item.latitude, item.longitude) }
          : item
      )
      .sort((a, b) => (a.distanceKm ?? Number.MAX_SAFE_INTEGER) - (b.distanceKm ?? Number.MAX_SAFE_INTEGER));
    total = withDistance.length;
    items = withDistance.slice((page - 1) * limit, page * limit);
  } else {
    const [result] = await Listing.aggregate([
      { $match: filter },
      ...ratingStages,
      { $sort: sortStages[query.sort || 'newest'] },
      {
        $facet: {
          items: [{ $skip: (page - 1) * limit }, { $limit: limit }],
          total: [{ $count: 'count' }]
        }
      }
    ]);
    items = result?.items || [];
    total = result?.total?.[0]?.count || 0;
  }

  items = await attachProviders(items);
  items = await attachFavorites(items, userId);

  return { items, total, page, pages: Math.max(1, Math.ceil(total / limit)) };
}

/** Listing cards (with rating + provider) for a set of ids — used by the AI assistant. */
export async function getListingCards(ids = []) {
  const objectIds = ids.filter(isValidId).map((id) => new mongoose.Types.ObjectId(String(id)));
  if (!objectIds.length) return [];
  const items = await Listing.aggregate([{ $match: { _id: { $in: objectIds } } }, ...ratingStages]);
  return attachProviders(items);
}

/* ---------------- Public discovery ---------------- */
router.get('/suggestions', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 60);
    if (!q) return res.json({ suggestions: [] });

    const rx = new RegExp(escapeRegex(q), 'i');
    const items = await Listing.find(
      { $or: [{ title: rx }, { category: rx }, { city: rx }, { area: rx }] },
      'title category city area'
    )
      .limit(10)
      .lean();

    const suggestions = [
      ...new Set(items.flatMap((item) => [item.title, item.category, item.city, item.area].filter((v) => v && rx.test(v))))
    ].slice(0, 8);
    res.json({ suggestions });
  } catch (err) {
    next(err);
  }
});

router.get('/categories', async (_req, res, next) => {
  try {
    const categories = await Listing.aggregate([
      { $group: { _id: { $toLower: { $trim: { input: '$category' } } }, count: { $sum: 1 } } },
      { $match: { _id: { $ne: '' } } },
      { $sort: { count: -1 } },
      { $limit: 12 },
      { $project: { _id: 0, name: '$_id', count: 1 } }
    ]);
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

router.get('/stats', async (_req, res, next) => {
  try {
    const [listings, providerIds, cities, reviewAgg] = await Promise.all([
      Listing.countDocuments(),
      Listing.distinct('postedBy'),
      Listing.distinct('city'),
      Listing.aggregate([
        { $unwind: '$reviews' },
        { $match: { 'reviews.isHidden': { $ne: true } } },
        { $group: { _id: null, count: { $sum: 1 }, avg: { $avg: '$reviews.rating' } } }
      ])
    ]);

    res.json({
      listings,
      providers: providerIds.length,
      cities: cities.filter(Boolean).length,
      reviews: reviewAgg[0]?.count || 0,
      avgRating: reviewAgg[0]?.avg ? Number(reviewAgg[0].avg.toFixed(1)) : null
    });
  } catch (err) {
    next(err);
  }
});

/* ---------------- Current user's listings ---------------- */
router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const items = await Listing.aggregate([
      { $match: { postedBy: new mongoose.Types.ObjectId(req.user.id) } },
      ...ratingStages,
      { $sort: { createdAt: -1 } }
    ]);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.get('/saved', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('favorites').lean();
    const ids = (user?.favorites || []).map((id) => new mongoose.Types.ObjectId(String(id)));
    let items = await Listing.aggregate([{ $match: { _id: { $in: ids } } }, ...ratingStages, { $sort: { createdAt: -1 } }]);
    items = (await attachProviders(items)).map((item) => ({ ...item, isFavorite: true }));
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

/* ---------------- CRUD ---------------- */
router.get('/', optionalAuth, validate({ query: listQuerySchema }), async (req, res, next) => {
  try {
    const result = await searchListings(req.validatedQuery, { userId: req.user?.id });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  requireAuth,
  authorize(...LISTING_ROLES),
  upload.single('photo'),
  validate({ body: createListingSchema }),
  async (req, res, next) => {
    try {
      const { isVerified, ...data } = req.body;
      const listing = new Listing({
        ...data,
        ...toGeoPayload(data),
        isVerified: req.user.role === ROLES.ADMIN ? Boolean(isVerified) : false,
        postedBy: req.user.id,
        photoPath: req.file?.path || ''
      });

      await listing.save();
      res.status(201).json(listing);
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid listing id' });

    const listing = await Listing.findById(req.params.id)
      .populate('postedBy', 'name email phone role avatarUrl bio city createdAt')
      .populate('reviews.user', 'name avatarUrl');

    if (!listing) return res.status(404).json({ message: 'Listing not found' });

    const ownerId = String(listing.postedBy?._id || listing.postedBy);
    const isOwner = req.user?.id && String(req.user.id) === ownerId;
    const isAdmin = req.user?.role === ROLES.ADMIN;

    // Do not count the owner's own visits.
    if (!isOwner) {
      await Listing.updateOne({ _id: listing._id }, { $inc: { viewsCount: 1 } });
      listing.viewsCount += 1;
    }

    let isFavorite = false;
    if (req.user?.id) {
      const user = await User.findById(req.user.id).select('favorites').lean();
      isFavorite = (user?.favorites || []).some((fav) => String(fav) === String(listing._id));
    }

    const data = listing.toObject();
    const visibleReviews = data.reviews.filter((review) => !review.isHidden);
    if (!isOwner && !isAdmin) data.reviews = visibleReviews;
    delete data.aiSummary;
    delete data.photoPublicId;

    // Contact email is only shared with signed-in users.
    if (!req.user && data.postedBy) delete data.postedBy.email;

    res.json({
      ...data,
      avgRating: visibleReviews.length
        ? Number((visibleReviews.reduce((sum, r) => sum + r.rating, 0) / visibleReviews.length).toFixed(1))
        : 0,
      reviewCount: visibleReviews.length,
      isFavorite,
      permissions: {
        canEdit: Boolean(isOwner || isAdmin),
        canReview: Boolean(req.user && !isOwner),
        canBook: Boolean(!isOwner)
      }
    });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAuth, upload.single('photo'), validate({ body: updateListingSchema }), async (req, res, next) => {
  try {
    const { error, listing } = await loadOwnedListing(req.params.id, req.user);
    if (error) return res.status(error.status).json({ message: error.message });

    const { isVerified, ...data } = req.body;
    Object.assign(listing, data, toGeoPayload({ ...listing.toObject(), ...data }));
    if (req.user.role === ROLES.ADMIN && isVerified !== undefined) listing.isVerified = isVerified;
    if (req.file) listing.photoPath = req.file.path;
    await listing.save();

    res.json(listing);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const { error, listing } = await loadOwnedListing(req.params.id, req.user);
    if (error) return res.status(error.status).json({ message: error.message });

    await Promise.all([listing.deleteOne(), User.updateMany({ favorites: listing._id }, { $pull: { favorites: listing._id } })]);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

/* ---------------- Reviews ---------------- */
router.post('/:id/reviews', requireAuth, validate({ body: reviewSchema }), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: 'Invalid listing id' });

    const listing = await Listing.findById(id);
    if (!listing) return res.status(404).json({ message: 'Listing not found' });

    if (String(listing.postedBy) === String(req.user.id)) {
      return res.status(403).json({ message: 'You cannot review your own listing', code: 'FORBIDDEN' });
    }

    const { rating, comment } = req.body;
    const existingReview = listing.reviews.find((review) => String(review.user) === String(req.user.id));

    if (existingReview) {
      existingReview.rating = rating;
      existingReview.comment = comment;
      existingReview.isHidden = false;
    } else {
      listing.reviews.push({ user: req.user.id, rating, comment });
      createNotification({
        userId: listing.postedBy,
        senderId: req.user.id,
        type: 'system',
        title: 'New review',
        message: `${req.user.name || 'Someone'} rated "${listing.title}" ${rating}/5.`,
        link: `/listing/${listing._id}`
      }).catch(() => {});
    }

    await listing.save();
    await listing.populate('reviews.user', 'name avatarUrl');

    res.status(existingReview ? 200 : 201).json({
      message: existingReview ? 'Review updated' : 'Review added',
      reviews: listing.reviews.filter((review) => !review.isHidden)
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:listingId/reviews/:reviewId', requireAuth, async (req, res, next) => {
  try {
    if (!isValidId(req.params.listingId)) return res.status(400).json({ message: 'Invalid listing id' });
    const listing = await Listing.findById(req.params.listingId);
    if (!listing) return res.status(404).json({ message: 'Listing not found' });

    const review = listing.reviews.id(req.params.reviewId);
    if (!review) return res.status(404).json({ message: 'Review not found' });

    // Only the review author or an admin can delete a review (owners can report, not erase, feedback).
    const canDelete = req.user.role === ROLES.ADMIN || String(review.user) === String(req.user.id);
    if (!canDelete) {
      return res.status(403).json({ message: 'Not allowed to remove this review' });
    }

    review.deleteOne();
    await listing.save();
    await listing.populate('reviews.user', 'name avatarUrl');

    res.json({ message: 'Review removed', reviews: listing.reviews.filter((r) => !r.isHidden) });
  } catch (err) {
    next(err);
  }
});

/* ---------------- Reports ---------------- */
router.post('/:id/report', requireAuth, validate({ body: reportSchema }), async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid listing id' });
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ message: 'Listing not found' });

    if (String(listing.postedBy) === String(req.user.id)) {
      return res.status(400).json({ message: 'You cannot report your own listing' });
    }

    const duplicate = await Report.exists({ reporterId: req.user.id, listingId: listing._id, status: 'open' });
    if (duplicate) {
      return res.status(409).json({ message: 'You already reported this listing. Our team is reviewing it.' });
    }

    await Report.create({
      reporterId: req.user.id,
      listingId: listing._id,
      reason: req.body.reason,
      details: req.body.details
    });

    await Listing.updateOne({ _id: listing._id }, { $inc: { reportsCount: 1 } });

    res.status(201).json({ message: 'Thanks — your report was sent to our moderators.' });
  } catch (err) {
    next(err);
  }
});

export default router;
