import mongoose from 'mongoose';

/**
 * Roles
 *  - user       : customer — browse, book, chat, review, save listings
 *  - provider   : can additionally post and manage listings, accept/reject bookings
 *  - admin      : full moderation access
 *  - community  : legacy role kept for existing data; treated like a provider
 */
export const ROLES = Object.freeze({
  USER: 'user',
  PROVIDER: 'provider',
  ADMIN: 'admin',
  COMMUNITY: 'community'
});

export const LISTING_ROLES = [ROLES.PROVIDER, ROLES.COMMUNITY, ROLES.ADMIN];

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    phone: { type: String, required: true, trim: true },
    role: { type: String, enum: Object.values(ROLES), default: ROLES.USER },
    googleId: { type: String, default: '' },
    avatarUrl: { type: String, trim: true, default: '' },
    bio: { type: String, trim: true, default: '', maxlength: 300 },
    city: { type: String, trim: true, default: '', maxlength: 80 },
    favorites: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Listing' }],

    // Account security
    isActive: { type: Boolean, default: true },
    tokenVersion: { type: Number, default: 0 },
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
    passwordResetTokenHash: { type: String, default: null, select: false },
    passwordResetExpires: { type: Date, default: null, select: false }
  },
  { timestamps: true }
);

userSchema.virtual('isLocked').get(function isLocked() {
  return Boolean(this.lockUntil && this.lockUntil.getTime() > Date.now());
});

userSchema.methods.registerFailedLogin = async function registerFailedLogin() {
  this.failedLoginAttempts = (this.failedLoginAttempts || 0) + 1;
  if (this.failedLoginAttempts >= MAX_FAILED_LOGINS) {
    this.lockUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
    this.failedLoginAttempts = 0;
  }
  await this.save();
};

userSchema.methods.registerSuccessfulLogin = async function registerSuccessfulLogin() {
  this.failedLoginAttempts = 0;
  this.lockUntil = null;
  this.lastLoginAt = new Date();
  await this.save();
};

userSchema.methods.canPostListings = function canPostListings() {
  return LISTING_ROLES.includes(this.role);
};

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    phone: this.phone,
    role: this.role,
    avatarUrl: this.avatarUrl || '',
    bio: this.bio || '',
    city: this.city || '',
    favorites: (this.favorites || []).map((fav) => fav?._id || fav),
    hasPassword: this.password !== 'google-oauth',
    googleLinked: Boolean(this.googleId),
    isActive: this.isActive,
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt
  };
};

export default mongoose.model('User', userSchema);
