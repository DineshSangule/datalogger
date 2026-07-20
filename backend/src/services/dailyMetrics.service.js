const { query } = require('../db/pool');
const { formatLocalDateOnly } = require('../utils/timezone.util');
const { aggregateDailyMetrics } = require('./readings.service');

async function upsertDailyMetric({ sensor_id, metric_date, min_value, max_value, avg_value, reading_count }) {
  await query(
    `INSERT INTO daily_sensor_metrics
       (sensor_id, metric_date, min_value, max_value, avg_value, reading_count)
     VALUES
       (:sensor_id, :metric_date, :min_value, :max_value, :avg_value, :reading_count)
     ON DUPLICATE KEY UPDATE
       min_value     = VALUES(min_value),
       max_value     = VALUES(max_value),
       avg_value     = VALUES(avg_value),
       reading_count = VALUES(reading_count)`,
    { sensor_id, metric_date, min_value, max_value, avg_value, reading_count },
  );
}

async function rollupAllSensors(date) {
  const targetDate = date ?? formatLocalDateOnly(new Date(Date.now() - 86400000));

  const sensors = await query(`SELECT id FROM sensors`);
  let rolled = 0;

  for (const sensor of sensors) {
    const metrics = await aggregateDailyMetrics(sensor.id, targetDate);
    if (!metrics) continue;
    await upsertDailyMetric(metrics);
    rolled += 1;
  }

  return { date: targetDate, rolled };
}

async function getSensorDailyMetrics(sensorId, days = 30) {
  const rows = await query(
    `SELECT metric_date, min_value, max_value, avg_value, reading_count
     FROM daily_sensor_metrics
     WHERE sensor_id = :sensor_id
     ORDER BY metric_date DESC
     LIMIT :days`,
    { sensor_id: sensorId, days },
  );
  return rows.map(r => ({
    date:         r.metric_date,
    minValue:     Number(r.min_value),
    maxValue:     Number(r.max_value),
    avgValue:     Number(r.avg_value),
    readingCount: Number(r.reading_count),
  }));
}

module.exports = { rollupAllSensors, upsertDailyMetric, getSensorDailyMetrics };
