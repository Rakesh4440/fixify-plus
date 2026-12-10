import crypto from 'crypto';
import jwt from 'jsonwebtoken';

export function signToken(user) {
  return jwt.sign(
    {
      id: String(user._id),
      role: user.role,
      email: user.email,
      name: user.name,
      tv: user.tokenVersion ?? 0
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

/** Creates a random one-time token and its SHA-256 hash (only the hash is stored). */
export function createOneTimeToken() {
  const token = crypto.randomBytes(32).toString('hex');
  return { token, hash: hashToken(token) };
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}
