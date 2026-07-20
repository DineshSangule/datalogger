const { query, queryOne } = require('../db/pool');
const { httpError } = require('../middleware/errorHandler');

const SENSOR_COLS = `
  s.id, s.gateway_id, s.slave_id, s.\`key\`, s.name, s.type, s.unit,
  s.min_value, s.max_value,
  s.tank_height, s.tank_area, s.sensor_offset, s.pins,
  s.created_at, s.updated_at,
  g.external_id AS gateway_external_id,
  g.name        AS gateway_name
`;

function parseJson(val, fallback) {
  if (val == null) return fallback;
  if (typeof val === 'object') return val;
  try { return JSON.parse(val); } catch { return fallback; }
}

function mapRow(row) {
  if (!row) return null;
  return {
    id:            row.id,
    gatewayId:     row.gateway_external_id,
    gatewayDbId:   row.gateway_id,
    gatewayName:   row.gateway_name,
    slaveId:       Number(row.slave_id),
    key:           row.key || '',
    name:          row.name,
    type:          row.type,
    unit:          row.unit,
    minValue:      Number(row.min_value),
    maxValue:      Number(row.max_value),
    tankHeight:    row.tank_height != null ? Number(row.tank_height) : null,
    tankArea:      row.tank_area   != null ? Number(row.tank_area)   : null,
    sensorOffset:  row.sensor_offset != null ? Number(row.sensor_offset) : null,
    pins:          parseJson(row.pins, null),
    createdAt:     row.created_at,
    updatedAt:     row.updated_at,
  };
}

async function listSensors({ gatewayDbId, gatewayExternalId, organizationId } = {}) {
  let sql = `
    SELECT ${SENSOR_COLS}
    FROM sensors s
    JOIN gateways g ON g.id = s.gateway_id
  `;
  const params = {};
  const conditions = [];

  if (gatewayDbId) {
    conditions.push('s.gateway_id = :gatewayDbId');
    params.gatewayDbId = gatewayDbId;
  }
  if (gatewayExternalId) {
    conditions.push('g.external_id = :gatewayExternalId');
    params.gatewayExternalId = gatewayExternalId;
  }
  if (organizationId) {
    conditions.push('g.organization_id = :organizationId');
    params.organizationId = organizationId;
  }

  if (conditions.length) sql += ' WHERE ' + conditions.join(' AND ');
  sql += ' ORDER BY s.slave_id ASC';

  const rows = await query(sql, params);
  return rows.map(mapRow);
}

async function getSensorById(id) {
  const row = await queryOne(
    `SELECT ${SENSOR_COLS}
     FROM sensors s
     JOIN gateways g ON g.id = s.gateway_id
     WHERE s.id = :id LIMIT 1`,
    { id },
  );
  if (!row) throw httpError(404, 'Sensor not found');
  return mapRow(row);
}

async function createSensor(gatewayDbId, data) {
  const result = await query(
    `INSERT INTO sensors
      (gateway_id, slave_id, \`key\`, name, type, unit, min_value, max_value,
       tank_height, tank_area, sensor_offset, pins)
     VALUES
      (:gateway_id, :slave_id, :key, :name, :type, :unit, :min_value, :max_value,
       :tank_height, :tank_area, :sensor_offset, :pins)`,
    {
      gateway_id:    gatewayDbId,
      slave_id:      data.slaveId    ?? 0,
      key:           data.key        ?? null,
      name:          data.name,
      type:          data.type,
      unit:          data.unit       ?? '',
      min_value:     data.minValue   ?? 0,
      max_value:     data.maxValue   ?? 100,
      tank_height:   data.tankHeight   ?? null,
      tank_area:     data.tankArea     ?? null,
      sensor_offset: data.sensorOffset ?? null,
      pins:          data.pins ? JSON.stringify(data.pins) : null,
    },
  );
  return getSensorById(result.insertId);
}

async function updateSensor(id, data) {
  await getSensorById(id);
  await query(
    `UPDATE sensors SET
       name          = COALESCE(:name,          name),
       type          = COALESCE(:type,          type),
       unit          = COALESCE(:unit,          unit),
       slave_id      = COALESCE(:slave_id,      slave_id),
       \`key\`         = COALESCE(:key,          \`key\`),
       min_value     = COALESCE(:min_value,     min_value),
       max_value     = COALESCE(:max_value,     max_value),
       tank_height   = COALESCE(:tank_height,   tank_height),
       tank_area     = COALESCE(:tank_area,     tank_area),
       sensor_offset = COALESCE(:sensor_offset, sensor_offset),
       pins          = COALESCE(:pins,          pins)
     WHERE id = :id`,
    {
      id,
      name:          data.name          ?? null,
      type:          data.type          ?? null,
      unit:          data.unit          ?? null,
      slave_id:      data.slaveId       ?? null,
      key:           data.key           ?? null,
      min_value:     data.minValue      ?? null,
      max_value:     data.maxValue      ?? null,
      tank_height:   data.tankHeight    ?? null,
      tank_area:     data.tankArea      ?? null,
      sensor_offset: data.sensorOffset  ?? null,
      pins:          data.pins !== undefined ? JSON.stringify(data.pins) : null,
    },
  );
  return getSensorById(id);
}

async function deleteSensor(id) {
  await getSensorById(id);
  await query(`DELETE FROM sensors WHERE id = :id`, { id });
}

module.exports = {
  listSensors,
  getSensorById,
  createSensor,
  updateSensor,
  deleteSensor,
};
