const { query, queryOne } = require('../db/pool');
const { httpError } = require('../middleware/errorHandler');

async function listOrganizations() {
  return query(
    `SELECT id, name, code, status, created_at, updated_at
     FROM organizations
     ORDER BY name ASC`,
  );
}

async function getOrganizationById(id) {
  const row = await queryOne(
    `SELECT id, name, code, status, created_at, updated_at
     FROM organizations
     WHERE id = :id`,
    { id },
  );
  if (!row) {
    throw httpError(404, 'Organization not found');
  }
  return row;
}

async function createOrganization(data) {
  const result = await query(
    `INSERT INTO organizations (name, code, status)
     VALUES (:name, :code, :status)`,
    data,
  );
  return getOrganizationById(result.insertId);
}

async function updateOrganization(id, data) {
  const existing = await getOrganizationById(id);
  await query(
    `UPDATE organizations
     SET name = :name, code = :code, status = :status
     WHERE id = :id`,
    { ...data, id },
  );
  return getOrganizationById(existing.id);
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
