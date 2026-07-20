const { query, queryOne } = require('../db/pool');
const { httpError } = require('../middleware/errorHandler');
const { generateHwid } = require('../utils/generateHwid');
const { getRedis } = require('../redis/client');
const { dlGatewayKey } = require('../utils/keys');

const GATEWAY_COLS = `
  g.id, g.organization_id, g.external_id, g.hwid,
  g.name, g.area, g.location,
  g.created_at, g.updated_at,
  COUNT(s.id)                                    AS total_sensors
`;

function mapRow(row) {
  if (!row) return null;
  return {
    id:              row.external_id,
    dbId:            row.id,
    organizationId:  row.organization_id,
    hwid:            row.hwid,
    name:            row.name,
    area:            row.area,
    location:        row.location,
    totalSensors:    Number(row.total_sensors   ?? 0),
    onlineSensors:   Number(row.total_sensors   ?? 0),
    offlineSensors:  0,
    createdAt:       row.created_at,
    updatedAt:       row.updated_at,
  };
}

async function listGateways(organizationId) {
  const rows = organizationId
    ? await query(
        `SELECT ${GATEWAY_COLS}
         FROM gateways g
         LEFT JOIN sensors s ON s.gateway_id = g.id
         WHERE g.organization_id = :organizationId
         GROUP BY g.id
         ORDER BY g.name ASC`,
        { organizationId },
      )
    : await query(
        `SELECT ${GATEWAY_COLS}
         FROM gateways g
         LEFT JOIN sensors s ON s.gateway_id = g.id
         GROUP BY g.id
         ORDER BY g.name ASC`,
      );
  return rows.map(mapRow);
}

async function getGatewayByExternalId(externalId, organizationId) {
  const row = await queryOne(
    `SELECT ${GATEWAY_COLS}
     FROM gateways g
     LEFT JOIN sensors s ON s.gateway_id = g.id
     WHERE g.external_id = :externalId
       AND (:organizationId IS NULL OR g.organization_id = :organizationId)
     GROUP BY g.id
     LIMIT 1`,
    { externalId, organizationId: organizationId ?? null },
  );
  if (!row) throw httpError(404, 'Gateway not found');
  return mapRow(row);
}

async function getGatewayByHwid(hwid) {
  const redis = await getRedis();
  const cached = await redis.get(dlGatewayKey(hwid));
  if (cached) return JSON.parse(cached);

  const row = await queryOne(
    `SELECT id, organization_id, external_id, hwid FROM gateways WHERE hwid = :hwid LIMIT 1`,
    { hwid },
  );
  if (row) {
    await redis.setEx(dlGatewayKey(hwid), 86400, JSON.stringify(row));
  }
  return row ?? null;
}

async function getGatewayDbRow(externalId) {
  const row = await queryOne(
    `SELECT id, organization_id, external_id, hwid FROM gateways WHERE external_id = :externalId LIMIT 1`,
    { externalId },
  );
  if (!row) throw httpError(404, 'Gateway not found');
  return row;
}

async function createGateway(data) {
  await query(
    `INSERT INTO gateways
      (organization_id, external_id, hwid, name, area, location)
     VALUES
      (:organization_id, :external_id, :hwid, :name, :area, :location)`,
    {
      organization_id:  data.organization_id,
      external_id:      data.external_id,
      hwid:             data.hwid || generateHwid(),
      name:             data.name,
      area:             data.area ?? '',
      location:         data.location ?? '',
    },
  );
  return getGatewayByExternalId(data.external_id, data.organization_id);
}

async function updateGateway(externalId, data) {
  const existing = await getGatewayDbRow(externalId);
  const redis = await getRedis();

  if (data.hwid && data.hwid !== existing.hwid) {
    await redis.del(dlGatewayKey(existing.hwid));
  }

  await query(
    `UPDATE gateways SET
       name     = COALESCE(:name,     name),
       area     = COALESCE(:area,     area),
       location = COALESCE(:location, location),
       hwid     = COALESCE(:hwid,     hwid)
     WHERE id = :id`,
    {
      id:       existing.id,
      name:     data.name     ?? null,
      area:     data.area     ?? null,
      location: data.location ?? null,
      hwid:     data.hwid     ?? null,
    },
  );

  if (data.hwid) await redis.del(dlGatewayKey(data.hwid));
  return getGatewayByExternalId(externalId, existing.organization_id);
}

async function deleteGateway(externalId) {
  const existing = await getGatewayDbRow(externalId);
  const redis = await getRedis();
  await redis.del(dlGatewayKey(existing.hwid));
  await query(`DELETE FROM gateways WHERE id = :id`, { id: existing.id });
}

module.exports = {
  listGateways,
  getGatewayByExternalId,
  getGatewayByHwid,
  getGatewayDbRow,
  createGateway,
  updateGateway,
  deleteGateway,
};
