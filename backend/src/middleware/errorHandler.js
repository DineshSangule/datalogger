function notFound(req, res) {
  res.status(404).json({ success: false, error: 'Not found', path: req.originalUrl });
}

function errorHandler(err, req, res, _next) {
  const status = err.status || 500;
  const message = err.message || 'Internal server error';
  if (status >= 500) {
    const { logger } = require('../utils/logger');
    logger.error(message, { stack: err.stack, path: req.originalUrl });
  }
  res.status(status).json({
    success: false,
    error: message,
    ...(err.details ? { details: err.details } : {}),
  });
}

function httpError(status, message, details) {
  const err = new Error(message);
  err.status = status;
  if (details) err.details = details;
  return err;
}

module.exports = { notFound, errorHandler, httpError };
