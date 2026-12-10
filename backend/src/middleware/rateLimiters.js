import rateLimit from 'express-rate-limit';

const isTest = process.env.NODE_ENV === 'test';

function limiter({ windowMinutes, max, message }) {
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    max: isTest ? 10_000 : max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message, code: 'RATE_LIMITED' }
  });
}

export const apiLimiter = limiter({
  windowMinutes: 15,
  max: Number(process.env.RATE_LIMIT_MAX || 300),
  message: 'Too many requests. Please slow down.'
});

export const authLimiter = limiter({
  windowMinutes: 15,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX || 20),
  message: 'Too many sign-in attempts. Please try again in a few minutes.'
});

export const aiLimiter = limiter({
  windowMinutes: 15,
  max: Number(process.env.AI_RATE_LIMIT_MAX || 40),
  message: 'AI request limit reached. Please try again shortly.'
});
