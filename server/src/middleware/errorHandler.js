import { AppError } from '../utils/AppError.js';

export function notFoundHandler(req, res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err instanceof AppError ? err.statusCode : 500;
  let message = err instanceof AppError ? err.message : 'Internal server error';
  let details = err instanceof AppError ? err.details : null;

  // Malformed JSON request body from express.json()
  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON in request body.';
  }

  // Invalid MongoDB ObjectId (CastError)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid identifier for field: ${err.path}`;
  }

  // MongoDB duplicate key error (E11000)
  if (err.code === 11000) {
    statusCode = 409;
    message = 'Duplicate record conflict.';
  }

  if (statusCode === 500) {
    console.error(err);
  }

  const body = { error: message };
  if (details !== null && details !== undefined) {
    body.details = details;
  }

  res.status(statusCode).json(body);
}
