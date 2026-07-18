const { query, queryOne } = require('../db/pool');
const { httpError } = require('../middleware/errorHandler');
const { audit } = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');

const SENSOR_COLS = `id, gateway_id, slave_id, name, type, unit, status, current_value,
  min_value, max_value, wifi_strength, tank_height, tank_area, sensor_offset, last_updated, created_at, updated_at`;

async function listByGateway(gatewayId) {
  return query(
    `SELECT ${SENSOR_COLS} FROM sensors WHERE gateway_id = :gatewayId ORDER BY slave_id ASC`,
    { gatewayId }
  );
}

async function getSensorById(id) {
  const row = await queryOne(`SELECT ${SENSOR_COLS} FROM sensors WHERE id = :id`, { id });
  if (!row) throw httpError(404, 'Sensor not found');
  return row;
}

async function getSensorWithPins(id) {
  const sensor = await getSensorById(id);
  const pins = await query(`SELECT pin, name, value FROM sensor_pins WHERE sensor_id = :id ORDER BY pin ASC`, { id });
  return { ...sensor, pins };
}

async function createSensor(gatewayId, data, actorId, ip) {
  // Verify gateway exists
  const { queryOne: qOne } = require('../db/pool');
  const gw = await qOne(`SELECT id FROM gateways WHERE id = :id`, { id: gatewayId });
  if (!gw) throw httpError(404, 'Gateway not found');

  const id = uuidv4();
  await query(
    `INSERT INTO sensors (id, gateway_id, slave_id, name, type, unit, status, current_value, min_value, max_value,
      wifi_strength, tank_height, tank_area, sensor_offset)
     VALUES (:id, :gateway_id, :slave_id, :name, :type, :unit, :status, :current_value, :min_value, :max_value,
      :wifi_strength, :tank_height, :tank_area, :sensor_offset)`,
    {
      id,
      gateway_id: gatewayId,
      slave_id: data.slaveId || 1,
      name: data.name,
      type: data.type,
      unit: data.unit || null,
      status: data.status || 'offline',
      current_value: data.currentValue ?? 0,
      min_value: data.minValue ?? 0,
      max_value: data.maxValue ?? 100,
      wifi_strength: data.wifiStrength ?? 0,
      tank_height: data.tankHeight ?? null,
      tank_area: data.tankArea ?? null,
      sensor_offset: data.sensorOffset ?? null,
    }
  );

  // Create IO pins for card type sensors
  if (data.type === 'card' && Array.isArray(data.pins)) {
    for (const pin of data.pins) {
      await query(
        `INSERT INTO sensor_pins (sensor_id, pin, name, value) VALUES (:sensor_id, :pin, :name, :value)`,
        { sensor_id: id, pin: pin.pin, name: pin.name, value: pin.value ?? 0 }
      );
    }
  }

  audit('SENSOR_CREATED', { userId: actorId, ip, resourceId: id, resource: 'sensors', details: { name: data.name } });
  return getSensorById(id);
}

async function updateSensor(id, data, actorId, ip) {
  await getSensorById(id);

  const fields = [];
  const params = { id };

  const map = {
    name: 'name', type: 'type', unit: 'unit', status: 'status',
    slaveId: 'slave_id', currentValue: 'current_value',
    minValue: 'min_value', maxValue: 'max_value',
    wifiStrength: 'wifi_strength', tankHeight: 'tank_height',
    tankArea: 'tank_area', sensorOffset: 'sensor_offset',
  };

  for (const [jsKey, dbCol] of Object.entries(map)) {
    if (data[jsKey] !== undefined) {
      fields.push(`${dbCol} = :${dbCol}`);
      params[dbCol] = data[jsKey];
    }
  }

  if (fields.length) {
    await query(`UPDATE sensors SET ${fields.join(', ')} WHERE id = :id`, params);
  }

  audit('SENSOR_UPDATED', { userId: actorId, ip, resourceId: id, resource: 'sensors' });
  return getSensorById(id);
}

async function updateSensorValue(id, value) {
  await query(
    `UPDATE sensors SET current_value = :value, last_updated = NOW(), status = 'online' WHERE id = :id`,
    { value, id }
  );
}

async function deleteSensor(id, actorId, ip) {
  await getSensorById(id);
  await query(`DELETE FROM sensors WHERE id = :id`, { id });
  audit('SENSOR_DELETED', { userId: actorId, ip, resourceId: id, resource: 'sensors' });
}

module.exports = {
  listByGateway, getSensorById, getSensorWithPins,
  createSensor, updateSensor, updateSensorValue, deleteSensor
};
