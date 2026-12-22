import { AppError } from '../utils/AppError.js';

export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source] ?? {});

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.map(String).join('.') || source,
        message: issue.message,
      }));
      return next(new AppError('Validation failed.', 400, details));
    }

    req.validated = req.validated || {};
    req.validated[source] = result.data;

    // Express 5 exposes req.query as a read-only getter, so only reassign req.body.
    if (source === 'body') {
      req.body = result.data;
    }

    return next();
  };
}
