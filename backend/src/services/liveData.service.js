const env = require('../config/env');
const { getRedis } = require('../redis/client');
const {
  dlLiveKey,
  dlSensorLastKey,
  DL_ACTIVITY_KEY,
} = require('../utils/keys');
const { formatLocalDateTime } = require('../utils/timezone.util');
const { getGatewayByHwid } = require('./gateways.service');
const { listSensors } = require('./sensors.service');

async function cacheLivePayload(hwid, payload) {
  const gateway = await getGatewayByHwid(hwid);
  if (!gateway) return null;

  const redis = await getRedis();
  const now = formatLocalDateTime();
  const ttl = env.liveDataTtlSeconds;

  const snapshot = { hwid, last_updated: now, data: payload };
  await redis.setEx(dlLiveKey(hwid), ttl, JSON.stringify(snapshot));

  const sensors = await listSensors({ gatewayDbId: gateway.id });
  const sensorMap = {};
  for (const s of sensors) {
    if (s.key) {
      sensorMap[s.key] = s;
    }
    sensorMap[String(s.slaveId)] = s;
  }

  if (payload.sensors && typeof payload.sensors === 'object') {
    for (const [slaveIdStr, sData] of Object.entries(payload.sensors)) {
      const sensor = sensorMap[slaveIdStr];
      if (!sensor) continue;

      const value = Number(sData.value ?? sData.v ?? 0);
      const unit = sData.unit ?? sensor.unit ?? '';

      const lastRec = { value, unit, recorded_at: now };
      await redis.setEx(dlSensorLastKey(sensor.id), ttl, JSON.stringify(lastRec));
    }
  }

  await redis.lPush(DL_ACTIVITY_KEY, JSON.stringify({
    time: now,
    hwid,
    msg: `${gateway.name ?? hwid} sent data`,
    type: 'info',
  }));
  await redis.lTrim(DL_ACTIVITY_KEY, 0, 99);

  return snapshot;
}

async function getGatewayLiveData(hwid) {
  const redis = await getRedis();
  const raw = await redis.get(dlLiveKey(hwid));
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

async function getSensorLiveData(sensorId) {
  const redis = await getRedis();
  const raw = await redis.get(dlSensorLastKey(sensorId));
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

async function getRecentActivity(limit = 20) {
  const redis = await getRedis();
  const items = await redis.lRange(DL_ACTIVITY_KEY, 0, limit - 1);
  return items.map(i => { try { return JSON.parse(i); } catch { return null; } }).filter(Boolean);
}

async function collectLiveReadingsForPersist() {
  const redis = await getRedis();
  const pattern = `${dlLiveKey('')}*`;

  let cursor = 0;
  const result = [];

  do {
    const reply = await redis.scan(cursor, { MATCH: pattern, COUNT: 100 });
    cursor = Number(reply.cursor);

    for (const key of reply.keys) {
      const raw = await redis.get(key);
      if (!raw) continue;
      let snap;
      try { snap = JSON.parse(raw); } catch { continue; }

      const hwid = snap.hwid;
      const payload = snap.data;
      if (!payload?.sensors) continue;

      const gateway = await getGatewayByHwid(hwid);
      if (!gateway) continue;

      const sensors = await listSensors({ gatewayDbId: gateway.id });
      const sensorMap = {};
      for (const s of sensors) {
        if (s.key) {
          sensorMap[s.key] = s;
        }
        sensorMap[String(s.slaveId)] = s;
      }

      for (const [slaveIdStr, sData] of Object.entries(payload.sensors)) {
        const sensor = sensorMap[slaveIdStr];
        if (!sensor) continue;
        result.push({
          sensorId: sensor.id,
          value: Number(sData.value ?? sData.v ?? 0),
          unit: sData.unit ?? sensor.unit ?? '',
          status: 'online',
          rawPayload: sData,
          recordedAt: snap.last_updated,
        });
      }
    }
  } while (cursor !== 0);

  return result;
}

module.exports = {
  cacheLivePayload,
  getGatewayLiveData,
  getSensorLiveData,
  getRecentActivity,
  collectLiveReadingsForPersist,
};
