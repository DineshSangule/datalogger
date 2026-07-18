const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { httpError } = require('./errorHandler');

/**
 * JWT authentication middleware.
 * Verifies Bearer token from Authorization header and attaches req.user.
 */
async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return next(httpError(401, 'Authentication required'));
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwt.secret);
    } catch {
      return next(httpError(401, 'Invalid or expired token'));
    }

    // Attach user info to request
    req.user = {
      id: payload.id,
      name: payload.name,
      email: payload.email,
    };
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { authenticate };
