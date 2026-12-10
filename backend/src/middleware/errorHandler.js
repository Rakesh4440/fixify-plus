import mongoose from 'mongoose';

export function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  const isProd = process.env.NODE_ENV === 'production';
  let status = err.status || err.statusCode || 500;
  let message = err.message || 'Server error';

  if (err instanceof mongoose.Error.CastError) {
    status = 400;
    message = `Invalid ${err.path}`;
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 400;
    message = Object.values(err.errors)[0]?.message || 'Invalid data';
  } else if (err?.code === 11000) {
    status = 409;
    message = 'A record with these details already exists';
  } else if (err?.message?.startsWith('Not allowed by CORS')) {
    status = 403;
  }

  if (status >= 500) {
    console.error('[error]', {
      method: req.method,
      path: req.originalUrl,
      message: err.message,
      stack: isProd ? undefined : err.stack
    });
  }

  res.status(status).json({
    message: status >= 500 && isProd ? 'Something went wrong. Please try again.' : message,
    ...(isProd || status < 500 ? {} : { stack: err.stack })
  });
}
