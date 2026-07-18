const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const env = require('../config/env');
const { getRedis } = require('../redis/client');
const { authTokenKey } = require('../utils/keys');

function ttlSecondsFromExpiresIn(expiresIn) {
  if (typeof expiresIn === 'number') {
    return expiresIn;
  }

  const match = String(expiresIn).match(/^(\d+)([smhd])$/i);
  if (!match) {
    return 8 * 60 * 60;
  }

  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = { s: 1, m: 60, h: 3600, d: 86400 };
  return value * (multipliers[unit] || 3600);
}

async function issueToken(user) {
  const jti = uuidv4();
  const payload = {
    sub: user.id,
    email: user.email,
    organizationId: user.organization_id,
    jti,
  };

  const token = jwt.sign(payload, env.jwt.secret, {
    expiresIn: env.jwt.expiresIn,
  });

  const ttl = ttlSecondsFromExpiresIn(env.jwt.expiresIn);
  const redis = await getRedis();
  const session = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    organizationId: user.organization_id,
    jti,
  };

  await redis.setEx(authTokenKey(jti), ttl, JSON.stringify(session));
  return { token, expiresIn: ttl, user: session };
}

async function revokeToken(jti) {
  const redis = await getRedis();
  await redis.del(authTokenKey(jti));
}

module.exports = { issueToken, revokeToken, ttlSecondsFromExpiresIn };
