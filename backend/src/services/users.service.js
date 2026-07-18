const { query, queryOne } = require('../db/pool');
const { httpError } = require('../middleware/errorHandler');

const USER_COLUMNS = `id, organization_id, email, alert_email, name, role, status, created_at, updated_at`;

async function listUsers(organizationId) {
  if (organizationId) {
    return query(
      `SELECT ${USER_COLUMNS}
       FROM users
       WHERE organization_id = :organizationId
       ORDER BY name ASC`,
      { organizationId },
    );
  }

  return query(
    `SELECT ${USER_COLUMNS}
     FROM users
     ORDER BY name ASC`,
  );
}

async function getUserById(id) {
  const row = await queryOne(
    `SELECT ${USER_COLUMNS}
     FROM users
     WHERE id = :id`,
    { id },
  );
  if (!row) {
    throw httpError(404, 'User not found');
  }
  return row;
}

async function createUser(data) {
  await query(
    `INSERT INTO users (organization_id, email, password, name, role, status)
     VALUES (:organization_id, :email, :password, :name, :role, :status)`,
    {
      ...data,
      email: data.email.trim().toLowerCase(),
    },
  );

  return queryOne(
    `SELECT ${USER_COLUMNS} FROM users WHERE email = :email LIMIT 1`,
    { email: data.email.trim().toLowerCase() },
  );
}

async function updateUser(id, data) {
  await getUserById(id);

  const fields = [];
  const params = { id };

  if (data.organization_id !== undefined) {
    fields.push('organization_id = :organization_id');
    params.organization_id = data.organization_id;
  }
  if (data.email !== undefined) {
    fields.push('email = :email');
    params.email = data.email.trim().toLowerCase();
  }
  if (data.password !== undefined) {
    fields.push('password = :password');
    params.password = data.password;
  }
  if (data.name !== undefined) {
    fields.push('name = :name');
    params.name = data.name;
  }
  if (data.role !== undefined) {
    fields.push('role = :role');
    params.role = data.role;
  }
  if (data.status !== undefined) {
    fields.push('status = :status');
    params.status = data.status;
  }

  if (fields.length) {
    await query(`UPDATE users SET ${fields.join(', ')} WHERE id = :id`, params);
  }

  return getUserById(id);
}

async function deleteUser(id) {
  await getUserById(id);
  await query(`DELETE FROM users WHERE id = :id`, { id });
}

module.exports = {
  listUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
};
