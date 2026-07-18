const { query, queryOne } = require('../db/pool');
const { httpError } = require('../middleware/errorHandler');
const { audit } = require('../utils/logger');

const GW_COLS = `
  g.id, g.name, g.imei, g.area, g.lat, g.lng, g.status, g.wifi_strength,
  g.register_date, g.expiry_date, g.created_at, g.updated_at,
  COUNT(s.id) AS total_sensors,
  SUM(CASE WHEN s.status = 'online' THEN 1 ELSE 0 END) AS online_sensors,
  SUM(CASE WHEN s.status = 'offline' THEN 1 ELSE 0 END) AS offline_sensors
`;

async function listGateways() {
  return query(`
    SELECT ${GW_COLS}
    FROM gateways g
    LEFT JOIN sensors s ON s.gateway_id = g.id
    GROUP BY g.id
    ORDER BY g.name ASC
  `);
}

async function getGatewayById(id) {
  const rows = await query(`
    SELECT ${GW_COLS}
    FROM gateways g
    LEFT JOIN sensors s ON s.gateway_id = g.id
    WHERE g.id = :id
    GROUP BY g.id
  `, { id });
  if (!rows.length) throw httpError(404, 'Gateway not found');
  return rows[0];
}

async function createGateway(data, actorId, ip) {
  const id = require('uuid').v4();
  await query(
    `INSERT INTO gateways (id, name, imei, area, lat, lng, status, wifi_strength, register_date, expiry_date)
     VALUES (:id, :name, :imei, :area, :lat, :lng, :status, :wifi_strength, :register_date, :expiry_date)`,
    {
      id,
      name: data.name,
      imei: data.imei || null,
      area: data.area || null,
      lat: data.lat ?? null,
      lng: data.lng ?? null,
      status: data.status || 'offline',
      wifi_strength: data.wifiStrength ?? 0,
      register_date: data.registerDate || null,
      expiry_date: data.expiryDate || null,
    }
  );
  audit('GATEWAY_CREATED', { userId: actorId, ip, resourceId: id, resource: 'gateways', details: { name: data.name } });
  return getGatewayById(id);
}

async function updateGateway(id, data, actorId, ip) {
  await getGatewayById(id);

  const fields = [];
  const params = { id };

  if (data.name !== undefined)          { fields.push('name = :name');                   params.name = data.name; }
  if (data.imei !== undefined)          { fields.push('imei = :imei');                   params.imei = data.imei; }
  if (data.area !== undefined)          { fields.push('area = :area');                   params.area = data.area; }
  if (data.lat !== undefined)           { fields.push('lat = :lat');                     params.lat = data.lat; }
  if (data.lng !== undefined)           { fields.push('lng = :lng');                     params.lng = data.lng; }
  if (data.status !== undefined)        { fields.push('status = :status');               params.status = data.status; }
  if (data.wifiStrength !== undefined)  { fields.push('wifi_strength = :wifi_strength'); params.wifi_strength = data.wifiStrength; }
  if (data.registerDate !== undefined)  { fields.push('register_date = :register_date'); params.register_date = data.registerDate; }
  if (data.expiryDate !== undefined)    { fields.push('expiry_date = :expiry_date');     params.expiry_date = data.expiryDate; }

  if (fields.length) {
    await query(`UPDATE gateways SET ${fields.join(', ')} WHERE id = :id`, params);
  }

  audit('GATEWAY_UPDATED', { userId: actorId, ip, resourceId: id, resource: 'gateways' });
  return getGatewayById(id);
}

async function deleteGateway(id, actorId, ip) {
  await getGatewayById(id);
  await query(`DELETE FROM gateways WHERE id = :id`, { id });
  audit('GATEWAY_DELETED', { userId: actorId, ip, resourceId: id, resource: 'gateways' });
}

module.exports = { listGateways, getGatewayById, createGateway, updateGateway, deleteGateway };
