import express from 'express';
import bcrypt from 'bcryptjs';
import passport from 'passport';
import mongoose from 'mongoose';
import { z } from 'zod';
import User, { ROLES } from '../models/User.js';
import Listing from '../models/Listing.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimiters.js';
import { createOneTimeToken, hashToken, signToken } from '../utils/token.js';
import { sendEmail } from '../utils/mailer.js';

const router = express.Router();
const BCRYPT_ROUNDS = process.env.NODE_ENV === 'test' ? 4 : 12;
let dummyHash;
const getDummyHash = () => (dummyHash ||= bcrypt.hashSync('timing-equalizer-password', BCRYPT_ROUNDS));
const RESET_TOKEN_MINUTES = 30;

const frontendUrl = () => (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
const googleEnabled = () =>
  Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_CALLBACK_URL);

/* ---------------- Validation schemas ---------------- */
const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/\d/, 'Password must contain a number');

const phoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, ''))
  .refine((value) => /^\+?\d{10,15}$/.test(value), 'Enter a valid phone number (10–15 digits)');

const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
  // Only customer/provider can be self-selected. Admin is never assignable from the client.
  role: z.enum([ROLES.USER, ROLES.PROVIDER]).optional().default(ROLES.USER)
});

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(128)
});

const profileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: phoneSchema.optional(),
  bio: z.string().trim().max(300).optional(),
  city: z.string().trim().max(80).optional(),
  avatarUrl: z.union([z.string().trim().url('Avatar must be a valid URL'), z.literal('')]).optional()
});

const changePasswordSchema = z.object({
  currentPassword: z.string().max(128).optional().default(''),
  newPassword: passwordSchema
});

const forgotSchema = z.object({ email: emailSchema });
const resetSchema = z.object({ token: z.string().min(20).max(200), password: passwordSchema });

function authResponse(user) {
  return { token: signToken(user), user: user.toSafeJSON() };
}

/* ---------------- Email + password ---------------- */
router.post('/register', authLimiter, validate({ body: registerSchema }), async (req, res, next) => {
  try {
    const { name, email, password, phone, role } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists', code: 'EMAIL_TAKEN' });
    }

    const user = await User.create({
      name,
      email,
      phone,
      role,
      password: await bcrypt.hash(password, BCRYPT_ROUNDS),
      lastLoginAt: new Date()
    });

    sendEmail({
      to: user.email,
      subject: 'Welcome to Fixify+',
      text: `Hi ${user.name}, welcome to Fixify+! Your ${role === ROLES.PROVIDER ? 'provider' : 'customer'} account is ready.`
    }).catch(() => {});

    return res.status(201).json(authResponse(user));
  } catch (err) {
    next(err);
  }
});

router.post('/login', authLimiter, validate({ body: loginSchema }), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const genericError = {
      message: 'Invalid email or password. If you signed up with Google, use "Continue with Google".',
      code: 'INVALID_CREDENTIALS'
    };

    const user = await User.findOne({ email });
    if (!user) {
      // Equalize timing so attackers cannot detect which emails exist.
      await bcrypt.compare(password, getDummyHash());
      return res.status(401).json(genericError);
    }

    if (user.isLocked) {
      const minutes = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
      return res.status(423).json({
        message: `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
        code: 'ACCOUNT_LOCKED'
      });
    }

    const isGoogleOnly = user.password === 'google-oauth';
    const ok = !isGoogleOnly && (await bcrypt.compare(password, user.password));
    if (!ok) {
      if (!isGoogleOnly) await user.registerFailedLogin();
      return res.status(401).json(genericError);
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'This account has been suspended. Contact support.', code: 'ACCOUNT_SUSPENDED' });
    }

    await user.registerSuccessfulLogin();
    res.json(authResponse(user));
  } catch (err) {
    next(err);
  }
});

/* ---------------- Current user ---------------- */
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user: user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

router.patch('/me', requireAuth, validate({ body: profileSchema }), async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    for (const key of ['name', 'phone', 'bio', 'city', 'avatarUrl']) {
      if (req.body[key] !== undefined) user[key] = req.body[key];
    }
    await user.save();

    // name is embedded in the token, so return a fresh one
    res.json(authResponse(user));
  } catch (err) {
    next(err);
  }
});

router.post('/change-password', requireAuth, validate({ body: changePasswordSchema }), async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const hasPassword = user.password !== 'google-oauth';
    if (hasPassword) {
      const ok = await bcrypt.compare(req.body.currentPassword, user.password);
      if (!ok) return res.status(400).json({ message: 'Current password is incorrect', code: 'WRONG_PASSWORD' });
    }

    user.password = await bcrypt.hash(req.body.newPassword, BCRYPT_ROUNDS);
    user.passwordChangedAt = new Date();
    user.tokenVersion = (user.tokenVersion || 0) + 1; // revoke every other session
    await user.save();

    res.json({ message: 'Password updated. Other devices have been signed out.', ...authResponse(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/logout-all', requireAuth, async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user.id, { $inc: { tokenVersion: 1 } });
    res.json({ message: 'Signed out from all devices' });
  } catch (err) {
    next(err);
  }
});

router.post('/become-provider', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (user.role === ROLES.USER) {
      user.role = ROLES.PROVIDER;
      await user.save();
    }

    res.json({ message: 'You can now post services and rentals.', ...authResponse(user) });
  } catch (err) {
    next(err);
  }
});

/* ---------------- Password reset ---------------- */
router.post('/forgot-password', authLimiter, validate({ body: forgotSchema }), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.body.email });

    if (user && user.isActive) {
      const { token, hash } = createOneTimeToken();
      user.passwordResetTokenHash = hash;
      user.passwordResetExpires = new Date(Date.now() + RESET_TOKEN_MINUTES * 60 * 1000);
      await user.save();

      const link = `${frontendUrl()}/reset-password?token=${token}`;
      const sent = await sendEmail({
        to: user.email,
        subject: 'Reset your Fixify+ password',
        text: `We received a request to reset your password. This link expires in ${RESET_TOKEN_MINUTES} minutes:\n\n${link}\n\nIf you did not request this, you can ignore this email.`,
        html: `<p>We received a request to reset your Fixify+ password.</p><p><a href="${link}">Reset your password</a> (expires in ${RESET_TOKEN_MINUTES} minutes)</p><p>If you did not request this, you can ignore this email.</p>`
      });

      if (!sent && process.env.NODE_ENV !== 'production') {
        console.log(`[auth] SMTP not configured. Password reset link for ${user.email}: ${link}`);
      }
    }

    // Same response whether or not the email exists (prevents account enumeration).
    res.json({ message: 'If an account exists for that email, a reset link has been sent.' });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', authLimiter, validate({ body: resetSchema }), async (req, res, next) => {
  try {
    const user = await User.findOne({
      passwordResetTokenHash: hashToken(req.body.token),
      passwordResetExpires: { $gt: new Date() }
    }).select('+passwordResetTokenHash +passwordResetExpires');

    if (!user) {
      return res.status(400).json({ message: 'This reset link is invalid or has expired.', code: 'RESET_INVALID' });
    }

    user.password = await bcrypt.hash(req.body.password, BCRYPT_ROUNDS);
    user.passwordResetTokenHash = null;
    user.passwordResetExpires = null;
    user.passwordChangedAt = new Date();
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    res.json({ message: 'Password reset successfully.', ...authResponse(user) });
  } catch (err) {
    next(err);
  }
});

/* ---------------- Google OAuth ---------------- */
router.get('/providers', (_req, res) => {
  res.json({ google: googleEnabled() });
});

router.get('/google', (req, res, next) => {
  if (!googleEnabled()) {
    return res.redirect(`${frontendUrl()}/login?error=google-not-configured`);
  }
  return passport.authenticate('google', { scope: ['profile', 'email'], session: false })(req, res, next);
});

router.get('/google/callback', (req, res, next) => {
  if (!googleEnabled()) {
    return res.redirect(`${frontendUrl()}/login?error=google-not-configured`);
  }

  return passport.authenticate('google', {
    session: false,
    failureRedirect: `${frontendUrl()}/login?error=google`
  })(req, res, async () => {
    try {
      if (!req.user?.isActive) {
        return res.redirect(`${frontendUrl()}/login?error=suspended`);
      }
      await req.user.registerSuccessfulLogin();
      // Token goes in the URL fragment so it is never sent to servers or written to access logs.
      res.redirect(`${frontendUrl()}/auth/callback#token=${encodeURIComponent(signToken(req.user))}`);
    } catch (err) {
      next(err);
    }
  });
});

/* ---------------- Favorites ---------------- */
router.post('/favorites/:listingId', requireAuth, async (req, res, next) => {
  try {
    const { listingId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(listingId)) {
      return res.status(400).json({ message: 'Invalid listing id' });
    }

    const [user, listing] = await Promise.all([User.findById(req.user.id), Listing.exists({ _id: listingId })]);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!listing) return res.status(404).json({ message: 'Listing not found' });

    const existing = user.favorites.some((id) => String(id) === listingId);
    if (existing) {
      user.favorites = user.favorites.filter((id) => String(id) !== listingId);
      await Listing.updateOne({ _id: listingId, favoritesCount: { $gt: 0 } }, { $inc: { favoritesCount: -1 } });
    } else {
      user.favorites.push(listingId);
      await Listing.updateOne({ _id: listingId }, { $inc: { favoritesCount: 1 } });
    }

    await user.save();
    res.json({ favorites: user.favorites, isFavorite: !existing });
  } catch (err) {
    next(err);
  }
});

export default router;
