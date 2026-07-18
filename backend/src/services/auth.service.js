const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { queryOne } = require('../db/pool');
const { httpError } = require('../middleware/errorHandler');
const env = require('../config/env');
const { audit } = require('../utils/logger');

async function login(email, password, ip) {
  const user = await queryOne(
    `SELECT id, name, email, password, status FROM users WHERE email = :email LIMIT 1`,
    { email: email.trim().toLowerCase() }
  );

  if (!user) {
    throw httpError(401, 'Invalid email or password');
  }

  if (user.status !== 'active') {
    throw httpError(403, 'Account is disabled');
  }

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) {
    throw httpError(401, 'Invalid email or password');
  }

  const token = jwt.sign(
    { id: user.id, name: user.name, email: user.email, jti: uuidv4() },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );

  audit('USER_LOGIN', { userId: user.id, ip, details: { email: user.email } });

  return {
    token,
    expiresIn: env.jwt.expiresIn,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
    },
  };
}

async function changePassword(userId, currentPassword, newPassword, ip) {
  const user = await queryOne(
    `SELECT id, password FROM users WHERE id = :id LIMIT 1`,
    { id: userId }
  );
  if (!user) throw httpError(404, 'User not found');

  const valid = await bcrypt.compare(currentPassword, user.password);
  if (!valid) throw httpError(401, 'Current password is incorrect');

  const hashed = await bcrypt.hash(newPassword, 12);
  const { query } = require('../db/pool');
  await query(`UPDATE users SET password = :password WHERE id = :id`, { password: hashed, id: userId });

  audit('PASSWORD_CHANGED', { userId, ip });
}

module.exports = { login, changePassword };
