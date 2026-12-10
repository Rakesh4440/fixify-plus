import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import passport from 'passport';

import { getDBStatus } from './config/db.js';
import { configurePassport } from './config/passport.js';
import { apiLimiter } from './middleware/rateLimiters.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import { isAIEnabled } from './services/ai/gemini.js';
import authRoutes from './routes/auth.js';
import bookingRoutes from './routes/bookings.js';
import conversationRoutes from './routes/conversations.js';
import notificationRoutes from './routes/notifications.js';
import adminRoutes from './routes/admin.js';
import listingRoutes from './routes/listings.js';
import aiRoutes from './routes/ai.js';

export function getAllowedOrigins() {
  return (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

export function createApp() {
  const app = express();
  const allowedOrigins = getAllowedOrigins();

  // Render / Vercel sit behind a proxy — needed for correct client IPs in rate limiting.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  /* ---------- Security headers & CORS ---------- */
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' } // allow images to load from the frontend domain
    })
  );

  const corsOptions = {
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (!allowedOrigins.length) return cb(null, true);
      const o = origin.replace(/\/$/, '');
      if (allowedOrigins.includes(o)) return cb(null, true);
      // Allow Vercel preview deployments of this project, e.g. fixify-plus-git-branch-user.vercel.app
      if (process.env.ALLOW_VERCEL_PREVIEWS === 'true' && /^https:\/\/fixify-plus[a-z0-9-]*\.vercel\.app$/.test(o)) {
        return cb(null, true);
      }
      return cb(new Error(`Not allowed by CORS: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204
  };
  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));

  /* ---------- Parsers & logs ---------- */
  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());
  if (process.env.NODE_ENV !== 'test') app.use(morgan(process.env.NODE_ENV === 'production' ? 'tiny' : 'dev'));
  app.use('/api', apiLimiter);

  configurePassport();
  app.use(passport.initialize());

  /* ---------- Legacy local uploads ---------- */
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const envDir = process.env.UPLOADS_DIR;
  const uploadsDir = envDir ? (path.isAbsolute(envDir) ? envDir : path.join(__dirname, '..', envDir)) : path.join(__dirname, '..', 'uploads');
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
  app.use(['/uploads', '/api/uploads'], express.static(uploadsDir));

  /* ---------- Health ---------- */
  app.get('/', (_req, res) => res.json({ name: 'Fixify+ API', status: 'ok', docs: '/api/health' }));
  app.get('/api/health', (_req, res) =>
    res.json({
      status: 'ok',
      time: new Date().toISOString(),
      db: getDBStatus().state,
      ai: isAIEnabled() ? 'enabled' : 'fallback'
    })
  );

  /* ---------- Routes ---------- */
  app.use('/api/auth', authRoutes);
  app.use('/api/listings', listingRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/conversations', conversationRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/ai', aiRoutes);

  /* ---------- Errors ---------- */
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
