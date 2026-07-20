const { query, queryOne } = require('../db/pool');
const { httpError } = require('../middleware/errorHandler');

const USER_COLS = 'id, organization_id, email, name, role, status, created_at, updated_at';

async function listUsers(organizationId) {
  return organizationId
    ? query(`SELECT ${USER_COLS} FROM users WHERE organization_id = :organizationId ORDER BY name ASC`, { organizationId })
    : query(`SELECT ${USER_COLS} FROM users ORDER BY name ASC`);
}

async function getUserById(id) {
  const row = await queryOne(`SELECT ${USER_COLS} FROM users WHERE id = :id LIMIT 1`, { id });
  if (!row) throw httpError(404, 'User not found');
  return row;
}

async function createUser({ organization_id, email, password, name, role = 'operator' }) {
  const result = await query(
    `INSERT INTO users (organization_id, email, password, name, role) VALUES (:org, :email, :password, :name, :role)`,
    { org: organization_id, email: email.trim().toLowerCase(), password, name, role },
  );
  return getUserById(result.insertId);
}

async function updateUser(id, { email, name, role, status, password }) {
  await getUserById(id);
  await query(
    `UPDATE users SET
       email    = COALESCE(:email,    email),
       name     = COALESCE(:name,     name),
       role     = COALESCE(:role,     role),
       status   = COALESCE(:status,   status),
       password = COALESCE(:password, password)
     WHERE id = :id`,
    {
      id,
      email:    email    ? email.trim().toLowerCase() : null,
      name:     name     ?? null,
      role:     role     ?? null,
      status:   status   ?? null,
      password: password ?? null,
    },
  );
  return getUserById(id);
}

async function deleteUser(id) {
  await getUserById(id);
  await query(`DELETE FROM users WHERE id = :id`, { id });
}

module.exports = { listUsers, getUserById, createUser, updateUser, deleteUser };
