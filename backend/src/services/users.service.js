const bcrypt = require('bcryptjs');
const { query, queryOne } = require('../db/pool');
const { httpError } = require('../middleware/errorHandler');
const { audit } = require('../utils/logger');

const USER_COLS = `id, name, email, status, created_at, updated_at`;

async function listUsers() {
  return query(`SELECT ${USER_COLS} FROM users ORDER BY name ASC`);
}

async function getUserById(id) {
  const row = await queryOne(`SELECT ${USER_COLS} FROM users WHERE id = :id`, { id });
  if (!row) throw httpError(404, 'User not found');
  return row;
}

async function createUser(data, actorId, ip) {
  // Check email unique
  const existing = await queryOne(`SELECT id FROM users WHERE email = :email`, { email: data.email.trim().toLowerCase() });
  if (existing) throw httpError(409, 'Email already in use');

  const hashed = await bcrypt.hash(data.password, 12);
  await query(
    `INSERT INTO users (name, email, password, status) VALUES (:name, :email, :password, :status)`,
    {
      name: data.name.trim(),
      email: data.email.trim().toLowerCase(),
      password: hashed,
      status: data.status || 'active',
    }
  );
  const created = await queryOne(`SELECT ${USER_COLS} FROM users WHERE email = :email`, { email: data.email.trim().toLowerCase() });
  audit('USER_CREATED', { userId: actorId, ip, resourceId: created.id, details: { email: created.email } });
  return created;
}

async function updateUser(id, data, actorId, ip) {
  await getUserById(id);

  const fields = [];
  const params = { id };

  if (data.name !== undefined) { fields.push('name = :name'); params.name = data.name.trim(); }
  if (data.email !== undefined) { fields.push('email = :email'); params.email = data.email.trim().toLowerCase(); }
  if (data.status !== undefined) { fields.push('status = :status'); params.status = data.status; }
  if (data.password !== undefined) {
    fields.push('password = :password');
    params.password = await bcrypt.hash(data.password, 12);
  }

  if (fields.length) {
    await query(`UPDATE users SET ${fields.join(', ')} WHERE id = :id`, params);
  }

  audit('USER_UPDATED', { userId: actorId, ip, resourceId: id });
  return getUserById(id);
}

async function deleteUser(id, actorId, ip) {
  await getUserById(id);
  await query(`DELETE FROM users WHERE id = :id`, { id });
  audit('USER_DELETED', { userId: actorId, ip, resourceId: id });
}

module.exports = { listUsers, getUserById, createUser, updateUser, deleteUser };
