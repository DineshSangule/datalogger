const { query } = require('../db/pool');
const { getRecentActivity } = require('./liveData.service');
const { formatLocalDateOnly } = require('../utils/timezone.util');

async function getSummary(organizationId) {
  const cond   = organizationId ? 'WHERE g.organization_id = :organizationId' : '';
  const params = organizationId ? { organizationId } : {};

  const [gwRow] = await query(
    `SELECT
       COUNT(DISTINCT g.id) AS total_gateways,
       COUNT(s.id)          AS total_sensors
     FROM gateways g
     LEFT JOIN sensors s ON s.gateway_id = g.id
     ${cond}`,
    params,
  );

  const totalGw = Number(gwRow?.total_gateways ?? 0);
  const totalSensors = Number(gwRow?.total_sensors ?? 0);

  return {
    totalGateways:   totalGw,
    onlineGateways:  0,
    offlineGateways: totalGw,
    totalSensors:    totalSensors,
    activeSensors:   0,
  };
}

async function getOnlineTrend(organizationId) {
  const cond   = organizationId ? 'AND g.organization_id = :organizationId' : '';
  const params = organizationId ? { organizationId } : {};

  const rows = await query(
    `SELECT
       HOUR(sr.recorded_at) AS hour,
       COUNT(DISTINCT s.gateway_id) AS online_count
     FROM sensor_readings sr
     JOIN sensors s ON s.id = sr.sensor_id
     JOIN gateways g ON g.id = s.gateway_id
     WHERE sr.recorded_at >= NOW() - INTERVAL 24 HOUR
       ${cond}
     GROUP BY HOUR(sr.recorded_at)
     ORDER BY hour ASC`,
    params,
  );

  const hourMap = {};
  for (const r of rows) hourMap[r.hour] = Number(r.online_count);

  return Array.from({ length: 24 }, (_, i) => ({
    hour:  `${i}:00`,
    count: hourMap[i] ?? 0,
  }));
}

async function getActivity(limit = 20) {
  return getRecentActivity(limit);
}

async function getDailyReadingCounts(organizationId, days = 7) {
  const cond   = organizationId ? 'AND g.organization_id = :organizationId' : '';
  const params = organizationId ? { organizationId, days } : { days };

  const rows = await query(
    `SELECT
       DATE(sr.recorded_at) AS date,
       COUNT(*)             AS reading_count
     FROM sensor_readings sr
     JOIN sensors s  ON s.id  = sr.sensor_id
     JOIN gateways g ON g.id  = s.gateway_id
     WHERE sr.recorded_at >= NOW() - INTERVAL :days DAY
       ${cond}
     GROUP BY DATE(sr.recorded_at)
     ORDER BY date ASC`,
    params,
  );

  return rows.map(r => ({
    date:         formatLocalDateOnly(r.date),
    readingCount: Number(r.reading_count),
  }));
}

module.exports = {
  getSummary,
  getOnlineTrend,
  getActivity,
  getDailyReadingCounts,
};
