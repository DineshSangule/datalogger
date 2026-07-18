const rateLimit = require('express-rate-limit');

/**
 * Create a rate limiter with configurable options.
 * @param {object} options - windowMs, max, message
 */
function createRateLimiter(options = {}) {
  return rateLimit({
    windowMs: options.windowMs || 60 * 1000,       // 1 minute default
    max: options.max || 100,                         // 100 requests/min default
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: options.message || 'Too many requests, please slow down',
    },
    skip: (req) => req.method === 'OPTIONS',
  });
}

// Auth routes — stricter limit
const authLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 10, message: 'Too many login attempts' });

// Global API limit
const globalLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 300 });

module.exports = { createRateLimiter, authLimiter, globalLimiter };
