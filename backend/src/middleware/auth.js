const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { getRedis } = require('../redis/client');
const { authTokenKey } = require('../utils/keys');
const { httpError } = require('./errorHandler');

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

    const redis = await getRedis();
    const sessionRaw = await redis.get(authTokenKey(payload.jti));
    if (!sessionRaw) {
      return next(httpError(401, 'Session expired or logged out'));
    }

    req.user = JSON.parse(sessionRaw);
    req.token = token;
    req.tokenJti = payload.jti;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { authenticate };
