/* eslint-disable no-console */
const fs = require('node:fs');
const path = require('node:path');

const OUTPUT_FILE =
  process.argv[2] || path.join(__dirname, 'daily_metrics_insert.sql');
const FROM_DATE = process.argv[3] || '';
const TO_DATE = process.argv[4] || '';

function main() {
  const sql = buildDailyMetricsInsertSql(FROM_DATE, TO_DATE);
  fs.writeFileSync(OUTPUT_FILE, `${sql}\n`, 'utf8');
  console.log(`Generated daily metrics SQL: ${OUTPUT_FILE}`);
}

function buildDailyMetricsInsertSql(fromDate, toDate) {
  const whereDate = buildDateFilter(fromDate, toDate);

  return `
INSERT INTO daily_metrics (
  organization_id,
  metric_date,
  power_kwh,
  runtime_hours,
  start_count,
  stop_count
)
SELECT
  x.organization_id,
  x.metric_date,
  ROUND(
    SUM(
      CASE
        WHEN x.status_norm = 'running'
          THEN ((x.voltage_r * x.current_r + x.voltage_y * x.current_y + x.voltage_b * x.current_b) * x.power_factor / 1000) * 0.25
        ELSE 0
      END
    ),
    2
  ) AS power_kwh,
  ROUND(
    SUM(CASE WHEN x.status_norm = 'running' THEN 0.25 ELSE 0 END),
    2
  ) AS runtime_hours,
  SUM(
    CASE
      WHEN x.prev_status_norm IS NOT NULL
        AND x.prev_status_norm <> 'running'
        AND x.status_norm = 'running'
      THEN 1 ELSE 0
    END
  ) AS start_count,
  SUM(
    CASE
      WHEN x.prev_status_norm = 'running'
        AND x.status_norm <> 'running'
      THEN 1 ELSE 0
    END
  ) AS stop_count
FROM (
  SELECT
    d.organization_id,
    DATE(dl.last_updated) AS metric_date,
    dl.device_id,
    dl.last_updated,
    LOWER(COALESCE(dl.status, 'offline')) AS status_norm,
    LAG(LOWER(COALESCE(dl.status, 'offline'))) OVER (
      PARTITION BY DATE(dl.last_updated), dl.device_id
      ORDER BY dl.last_updated
    ) AS prev_status_norm,
    CAST(COALESCE(dl.voltage_r, 0) AS DECIMAL(12, 2)) AS voltage_r,
    CAST(COALESCE(dl.voltage_y, 0) AS DECIMAL(12, 2)) AS voltage_y,
    CAST(COALESCE(dl.voltage_b, 0) AS DECIMAL(12, 2)) AS voltage_b,
    CAST(COALESCE(dl.current_r, 0) AS DECIMAL(12, 2)) AS current_r,
    CAST(COALESCE(dl.current_y, 0) AS DECIMAL(12, 2)) AS current_y,
    CAST(COALESCE(dl.current_b, 0) AS DECIMAL(12, 2)) AS current_b,
    CAST(COALESCE(d.power_factor, 0.90) AS DECIMAL(6, 3)) AS power_factor
  FROM device_logs dl
  INNER JOIN devices d ON d.id = dl.device_id
  WHERE 1 = 1
  ${whereDate}
) AS x
GROUP BY
  x.organization_id,
  x.metric_date
ON DUPLICATE KEY UPDATE
  power_kwh = VALUES(power_kwh),
  runtime_hours = VALUES(runtime_hours),
  start_count = VALUES(start_count),
  stop_count = VALUES(stop_count),
  updated_at = CURRENT_TIMESTAMP;
`.trim();
}

function buildDateFilter(fromDate, toDate) {
  const from = normalizeDate(fromDate);
  const to = normalizeDate(toDate);

  if (!from && !to) {
    return '';
  }
  if (from && to) {
    return `AND DATE(dl.last_updated) BETWEEN '${from}' AND '${to}'`;
  }
  if (from) {
    return `AND DATE(dl.last_updated) >= '${from}'`;
  }
  return `AND DATE(dl.last_updated) <= '${to}'`;
}

function normalizeDate(value) {
  const v = String(value || '').trim();
  if (!v) {
    return '';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    throw new Error(`Invalid date "${v}". Use YYYY-MM-DD format.`);
  }
  return v;
}

main();
