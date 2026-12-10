import { ZodError } from 'zod';

/**
 * validate({ body, query, params }) — parses the request with zod schemas and
 * replaces the request parts with the parsed (trimmed / coerced) values.
 */
export function validate(schemas = {}) {
  return (req, res, next) => {
    try {
      if (schemas.body) req.body = schemas.body.parse(req.body ?? {});
      if (schemas.query) req.validatedQuery = schemas.query.parse(req.query ?? {});
      if (schemas.params) req.params = schemas.params.parse(req.params ?? {});
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const errors = err.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message
        }));
        return res.status(400).json({
          message: errors[0]?.message || 'Invalid request',
          code: 'VALIDATION_ERROR',
          errors
        });
      }
      next(err);
    }
  };
}
