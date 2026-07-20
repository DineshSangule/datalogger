const { query, queryOne } = require('../db/pool');
const { httpError } = require('../middleware/errorHandler');

async function listOrganizations() {
  return query(`SELECT id, name, code, status, created_at, updated_at FROM organizations ORDER BY name ASC`);
}

async function getOrganizationById(id) {
  const row = await queryOne(
    `SELECT id, name, code, status, created_at, updated_at FROM organizations WHERE id = :id LIMIT 1`,
    { id },
  );
  if (!row) throw httpError(404, 'Organization not found');
  return row;
}

async function createOrganization({ name, code, status = 'active' }) {
  const result = await query(
    `INSERT INTO organizations (name, code, status) VALUES (:name, :code, :status)`,
    { name, code, status },
  );
  return getOrganizationById(result.insertId);
}

async function updateOrganization(id, { name, code, status }) {
  await getOrganizationById(id);
  await query(
    `UPDATE organizations SET
       name   = COALESCE(:name,   name),
       code   = COALESCE(:code,   code),
       status = COALESCE(:status, status)
     WHERE id = :id`,
    { id, name: name ?? null, code: code ?? null, status: status ?? null },
  );
  return getOrganizationById(id);
}

async function deleteOrganization(id) {
  await getOrganizationById(id);
  await query(`DELETE FROM organizations WHERE id = :id`, { id });
}

module.exports = {
  listOrganizations,
  getOrganizationById,
  createOrganization,
  updateOrganization,
  deleteOrganization,
};
