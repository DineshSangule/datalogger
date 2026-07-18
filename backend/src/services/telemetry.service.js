const { query, queryOne } = require('../db/pool');

/**
 * Push a new telemetry reading for a sensor.
 */
async function pushReading(sensorId, value) {
  await query(
    `INSERT INTO telemetry (sensor_id, value, recorded_at) VALUES (:sensor_id, :value, NOW())`,
    { sensor_id: sensorId, value }
  );
}

/**
 * Get telemetry readings for a sensor between a date range.
 * @param {string} sensorId
 * @param {string} from  - ISO datetime string
 * @param {string} to    - ISO datetime string
 * @param {number} limit - max records (default 500)
 */
async function getReadings(sensorId, from, to, limit = 500) {
  const params = { sensorId, limit };
  let whereExtra = '';

  if (from) { whereExtra += ' AND recorded_at >= :from'; params.from = from; }
  if (to)   { whereExtra += ' AND recorded_at <= :to';   params.to = to; }

  return query(
    `SELECT id, value, recorded_at AS timestamp
     FROM telemetry
     WHERE sensor_id = :sensorId ${whereExtra}
     ORDER BY recorded_at DESC
     LIMIT :limit`,
    params
  );
}

/**
 * Get aggregated stats (avg, min, max, count) for a sensor.
 * @param {string} sensorId
 * @param {string} from
 * @param {string} to
 */
async function getStats(sensorId, from, to) {
  const params = { sensorId };
  let whereExtra = '';

  if (from) { whereExtra += ' AND recorded_at >= :from'; params.from = from; }
  if (to)   { whereExtra += ' AND recorded_at <= :to';   params.to = to; }

  return queryOne(
    `SELECT
       AVG(value) AS avg_value,
       MIN(value) AS min_value,
       MAX(value) AS max_value,
       COUNT(*)   AS count
     FROM telemetry
     WHERE sensor_id = :sensorId ${whereExtra}`,
    params
  );
}

/**
 * Clean up old telemetry records (keep last N days).
 */
async function pruneOldReadings(days = 90) {
  const result = await query(
    `DELETE FROM telemetry WHERE recorded_at < DATE_SUB(NOW(), INTERVAL :days DAY)`,
    { days }
  );
  return result.affectedRows ?? 0;
}

module.exports = { pushReading, getReadings, getStats, pruneOldReadings };
