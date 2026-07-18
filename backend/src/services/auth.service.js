const { queryOne } = require('../db/pool');
const { httpError } = require('../middleware/errorHandler');
const { issueToken, revokeToken } = require('./token.service');

async function login(email, password) {
  const user = await queryOne(
    `SELECT id, organization_id, email, password, name, role, status
     FROM users
     WHERE email = :email
     LIMIT 1`,
    { email: email.trim().toLowerCase() },
  );

  if (!user || user.status !== 'active') {
    throw httpError(401, 'Invalid email or password');
  }

  if (user.password !== password) {
    throw httpError(401, 'Invalid email or password');
  }

  return issueToken(user);
}

async function logout(jti) {
  if (jti) {
    await revokeToken(jti);
  }
}

async function verifyPassword(userId, password) {
  if (!password) {
    throw httpError(400, 'Password is required');
  }

  const user = await queryOne(
    `SELECT password FROM users WHERE id = :id LIMIT 1`,
    { id: userId },
  );

  if (!user || user.password !== password) {
    throw httpError(401, 'Invalid password');
  }

  return true;
}

module.exports = { login, logout, verifyPassword };
