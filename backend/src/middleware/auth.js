import jwt from 'jsonwebtoken';
import User from '../models/User.js';

function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

/**
 * Verifies a JWT and loads the user from the database so that:
 *  - deleted or suspended accounts are rejected immediately
 *  - role changes take effect without waiting for the token to expire
 *  - "sign out everywhere" / password changes revoke old tokens (tokenVersion)
 */
export async function resolveUserFromToken(token) {
  if (!token) return { error: { status: 401, message: 'Authentication required' } };

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    const expired = err?.name === 'TokenExpiredError';
    return {
      error: {
        status: 401,
        code: expired ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID',
        message: expired ? 'Session expired. Please sign in again.' : 'Invalid session token'
      }
    };
  }

  const user = await User.findById(decoded.id).select('name email role isActive tokenVersion');
  if (!user) return { error: { status: 401, code: 'USER_NOT_FOUND', message: 'Account no longer exists' } };
  if (!user.isActive) return { error: { status: 403, code: 'ACCOUNT_SUSPENDED', message: 'This account has been suspended' } };
  if ((decoded.tv ?? 0) !== (user.tokenVersion ?? 0)) {
    return { error: { status: 401, code: 'TOKEN_REVOKED', message: 'Session was signed out. Please sign in again.' } };
  }

  return {
    user: {
      id: String(user._id),
      role: user.role,
      name: user.name,
      email: user.email
    }
  };
}

export async function requireAuth(req, res, next) {
  try {
    const { user, error } = await resolveUserFromToken(extractToken(req));
    if (error) return res.status(error.status).json({ message: error.message, code: error.code });
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(req, _res, next) {
  const token = extractToken(req);
  if (!token) return next();

  try {
    const { user } = await resolveUserFromToken(token);
    req.user = user || null;
  } catch (_err) {
    req.user = null;
  }
  next();
}

/** Role-based authorization. Use after requireAuth. */
export function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'You do not have permission to perform this action',
        code: 'FORBIDDEN',
        requiredRoles: roles
      });
    }

    next();
  };
}

export default requireAuth;
