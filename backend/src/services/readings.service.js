const { query } = require('../db/pool');
const {
  formatLocalDateTime,
  formatLocalDateOnly,
  parseLocalDayStart,
  parseLocalDayEnd,
} = require('../utils/timezone.util');

const BUCKET_MS = 15 * 60 * 1000;

async function insertReading(sensorId, { value, unit, status, rawPayload, recordedAt }) {
  const at = recordedAt ? formatLocalDateTime(new Date(recordedAt)) : formatLocalDateTime();
  await query(
    `INSERT INTO sensor_readings (sensor_id, value, unit, raw_payload, status, recorded_at)
     VALUES (:sensor_id, :value, :unit, :raw_payload, :status, :recorded_at)`,
    {
      sensor_id:   sensorId,
      value:       value ?? 0,
      unit:        unit  ?? '',
      raw_payload: rawPayload ? JSON.stringify(rawPayload) : null,
      status:      status ?? 'online',
      recorded_at: at,
    },
  );
}

async function listReadings(sensorId, { startDate, endDate, frequency = '15min' } = {}) {
  const start = (startDate ? parseLocalDayStart(startDate) : new Date(Date.now() - 86400000)) ?? new Date(Date.now() - 86400000);
  const end   = (endDate   ? parseLocalDayEnd(endDate)     : new Date()) ?? new Date();

  const rows = await query(
    `SELECT value, unit, status, recorded_at
     FROM sensor_readings
     WHERE sensor_id = :sensor_id
       AND recorded_at BETWEEN :start AND :end
     ORDER BY recorded_at ASC`,
    {
      sensor_id: sensorId,
      start:     formatLocalDateTime(start),
      end:       formatLocalDateTime(end),
    },
  );

  if (frequency === 'raw') {
    return rows.map(r => ({
      timestamp:   r.recorded_at,
      value:       Number(r.value),
      unit:        r.unit,
      status:      r.status,
    }));
  }

  const bucketMs = {
    '1min':  60_000,
    '5min':  5  * 60_000,
    '15min': 15 * 60_000,
    '1h':    60 * 60_000,
  }[frequency] ?? BUCKET_MS;

  const buckets = new Map();
  for (const row of rows) {
    const at  = new Date(row.recorded_at);
    const key = Math.floor(at.getTime() / bucketMs) * bucketMs;
    if (!buckets.has(key)) buckets.set(key, { sum: 0, count: 0, unit: row.unit, status: row.status });
    const b = buckets.get(key);
    b.sum   += Number(row.value);
    b.count += 1;
    b.status = row.status;
  }

  return [...buckets.entries()]
    .sort(([a], [b]) => a - b)
    .map(([ts, b]) => ({
      timestamp:   new Date(ts).toISOString(),
      value:       +(b.sum / b.count).toFixed(4),
      unit:        b.unit,
      status:      b.status,
    }));
}

async function bulkInsert(records) {
  if (!records.length) return;
  for (const r of records) {
    await insertReading(r.sensorId, r);
  }
}

async function aggregateDailyMetrics(sensorId, date) {
  const start = parseLocalDayStart(date);
  const end   = parseLocalDayEnd(date);

  const [row] = await query(
    `SELECT
       MIN(value) AS min_value,
       MAX(value) AS max_value,
       AVG(value) AS avg_value,
       COUNT(*)   AS reading_count
     FROM sensor_readings
     WHERE sensor_id = :sensor_id
       AND recorded_at BETWEEN :start AND :end`,
    {
      sensor_id: sensorId,
      start: formatLocalDateTime(start),
      end:   formatLocalDateTime(end),
    },
  );

  if (!row || row.reading_count === 0) return null;

  return {
    sensor_id:     sensorId,
    metric_date:   formatLocalDateOnly(start),
    min_value:     Number(row.min_value ?? 0),
    max_value:     Number(row.max_value ?? 0),
    avg_value:     Number(row.avg_value ?? 0),
    reading_count: Number(row.reading_count),
  };
}

module.exports = {
  insertReading,
  listReadings,
  bulkInsert,
  aggregateDailyMetrics,
};
