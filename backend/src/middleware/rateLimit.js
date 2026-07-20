const env = require('../config/env');
const { getRedis } = require('../redis/client');
const { rateLimitKey } = require('../utils/keys');

function createRateLimiter(routeKey) {
  return async (req, res, next) => {
    if (env.nodeEnv === 'development') {
      return next();
    }
    try {
      const redis = await getRedis();
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const key = rateLimitKey(ip, routeKey);
      const windowSec = Math.ceil(env.rateLimit.windowMs / 1000);

      const count = await redis.incr(key);
      if (count === 1) {
        await redis.expire(key, windowSec);
      }

      res.setHeader('X-RateLimit-Limit', String(env.rateLimit.max));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, env.rateLimit.max - count)));

      if (count > env.rateLimit.max) {
        return res.status(429).json({ error: 'Too many requests' });
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = { createRateLimiter };
