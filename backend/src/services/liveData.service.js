const env = require('../config/env');
const { query } = require('../db/pool');
const { getRedis } = require('../redis/client');
const { PHMC_LAST_UPDATED_PREFIX, phmcLastUpdatedKey, phmcLiveKey } = require('../utils/keys');
const { buildLiveTelemetryRecord, hasTelemetryMetrics } = require('../utils/mqttPayload');
const {
  formatLocalDateTime,
  parseLocalDateTime,
} = require('../utils/timezone.util');
const { getDeviceByHwid } = require('./devices.service');
const { httpError } = require('../middleware/errorHandler');

/**
 * Cache vidani/mc/<imei>/data in Redis.
 * Key: phmc:last_updated:<imei>
 * Value: { last_updated: "YYYY-MM-DD HH:MM:SS", data: <device payload> }
 */
async function cacheDeviceMqttData(imei, payload) {
  const device = await getDeviceByHwid(imei);
  if (!device) {
    const err = new Error(`Device not found for hwid ${imei}`);
    err.statusCode = 404;
    throw err;
  }

  const previousCached = await getDeviceMqttData(imei);
  const { handleDeviceTelemetry } = require('./deviceRuntime.service');
  await handleDeviceTelemetry(device, previousCached?.data ?? null, payload);

  const record = {
    last_updated: formatLocalDateTime(),
    data: payload,
  };

  const redis = await getRedis();
  await redis.set(
    phmcLastUpdatedKey(imei),
    JSON.stringify(record)
  );
  await redis.setEx(
    phmcLiveKey(device.hwid),
    env.liveDataTtlSeconds,
    JSON.stringify(record),
  );

  return record;
}

async function getDeviceMqttData(imei) {
  const redis = await getRedis();
  const raw = await redis.get(phmcLastUpdatedKey(imei));
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function cacheMqttMessage(hwid, payload, channel) {
  console.log('[cacheMqttMessage] hwid:', hwid, 'payload:', payload, 'channel:', channel);
  if (channel === 'data') {
    return cacheDeviceMqttData(hwid, payload);
  }
  return null;
}

async function setLiveData(externalId, payload) {
  const { getDeviceDbRowByExternalId } = require('./devices.service');
  const device = await getDeviceDbRowByExternalId(externalId);
  return cacheDeviceMqttData(device.hwid, payload);
}

async function getLiveData(externalId) {
  const { getDeviceDbRowByExternalId } = require('./devices.service');
  const device = await getDeviceDbRowByExternalId(externalId);
  const cached = await getDeviceMqttData(device.hwid);

  if (!cached?.data) {
    throw httpError(404, 'No live data cached for this device');
  }

  const telemetry = buildLiveTelemetryRecord(cached.data, device.hwid, 'data');
  return {
    deviceId: device.id,
    externalId: device.external_id,
    hwid: device.hwid,
    last_updated: cached.last_updated,
    data: cached.data,
    ...telemetry,
  };
}

async function insertDeviceLog(record) {
  const lastUpdated =
    parseLocalDateTime(record.last_updated ?? record.received_at) ?? new Date();

  await query(
    `INSERT INTO device_logs (
      device_id,
      voltage_r, voltage_y, voltage_b,
      current_r, current_y, current_b,
      status, fault, last_updated
    ) VALUES (
      :device_id,
      :voltage_r, :voltage_y, :voltage_b,
      :current_r, :current_y, :current_b,
      :status, :fault, :last_updated
    )`,
    {
      device_id: record.deviceId,
      voltage_r: record.voltage_r ?? 0,
      voltage_y: record.voltage_y ?? 0,
      voltage_b: record.voltage_b ?? 0,
      current_r: record.current_r ?? 0,
      current_y: record.current_y ?? 0,
      current_b: record.current_b ?? 0,
      status: record.status ?? 'offline',
      fault: JSON.stringify(record.fault ?? []),
      last_updated: formatLocalDateTime(lastUpdated),
    },
  );
}

async function persistCachedRecord(imei, cached) {
  if (!cached?.data) {
    return false;
  }

  const device = await getDeviceByHwid(imei);
  if (!device) {
    return false;
  }

  const telemetry = buildLiveTelemetryRecord(cached.data, imei, 'data');
  if (!hasTelemetryMetrics(telemetry)) {
    return false;
  }

  await insertDeviceLog({
    deviceId: device.id,
    last_updated: cached.last_updated,
    ...telemetry,
  });
  return true;
}

async function scanAndPersistAllLiveKeys() {
  const redis = await getRedis();
  let cursor = 0;
  let saved = 0;

  do {
    const reply = await redis.scan(cursor, {
      MATCH: `${PHMC_LAST_UPDATED_PREFIX}*`,
      COUNT: 100,
    });
    cursor = Number(reply.cursor);
    const keys = reply.keys;

    for (const key of keys) {
      const imei = key.slice(PHMC_LAST_UPDATED_PREFIX.length);
      const raw = await redis.get(key);
      if (!raw) {
        continue;
      }

      let cached;
      try {
        cached = JSON.parse(raw);
      } catch {
        continue;
      }

      const ok = await persistCachedRecord(imei, cached);
      if (ok) {
        saved += 1;
      }
    }
  } while (cursor !== 0);

  return { saved };
}

async function persistCachedLiveDataToDatabase() {
  return scanAndPersistAllLiveKeys();
}

module.exports = {
  cacheDeviceMqttData,
  getDeviceMqttData,
  cacheMqttMessage,
  setLiveData,
  getLiveData,
  insertDeviceLog,
  persistCachedLiveDataToDatabase,
  scanAndPersistAllLiveKeys,
  formatLocalDateTime,
};
