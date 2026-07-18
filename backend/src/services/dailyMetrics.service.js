const { query } = require('../db/pool');
const { resolvePowerFactor } = require('../utils/powerFactor.util');
const {
  parseLocalDateTime,
  parseLocalDayStart,
  parseLocalDayEnd,
  formatLocalDateOnly,
} = require('../utils/timezone.util');

const BUCKET_HOURS = 15 / 60;

function formatDateOnly(date) {
  const y = date.getFullYear();
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${mo}-${d}`;
}

function round2(value) {
  return Math.round(Number(value) * 100) / 100;
}

function calcRowPowerKw(row) {
  const pf = resolvePowerFactor(row.power_factor, row.device_id);
  const vR = Number(row.voltage_r) || 0;
  const vY = Number(row.voltage_y) || 0;
  const vB = Number(row.voltage_b) || 0;
  const cR = Number(row.current_r) || 0;
  const cY = Number(row.current_y) || 0;
  const cB = Number(row.current_b) || 0;
  return ((vR * cR + vY * cY + vB * cB) * pf) / 1000;
}

function isRunningStatus(status) {
  return String(status ?? '').toLowerCase() === 'running';
}

/**
 * Recompute daily_metrics for one organization and calendar day.
 * Uses real run sessions from device_runtime_report for runtime and counts,
 * and device_logs for average power calculation.
 */
async function rollupOrganizationDay(organizationId, metricDate) {
  // 1. Fetch runtime spent per device starting on metricDate
  const sessions = await query(
    `SELECT
      r.device_id AS deviceId,
      r.runtime_spent AS runtimeSpent
     FROM device_runtime_report r
     INNER JOIN devices d ON d.id = r.device_id
     WHERE d.organization_id = :organization_id
       AND DATE(r.start_time) = :metric_date`,
    {
      organization_id: organizationId,
      metric_date: metricDate,
    },
  );

  let totalRuntimeSeconds = 0;
  const deviceRuntimeMap = new Map(); // deviceId -> decimal hours
  for (const session of sessions) {
    const rSecs = Number(session.runtimeSpent || 0);
    totalRuntimeSeconds += rSecs;
    const currentHrs = deviceRuntimeMap.get(session.deviceId) || 0;
    deviceRuntimeMap.set(session.deviceId, currentHrs + (rSecs / 3600.0));
  }

  // 2. Fetch start and stop counts for this day
  const [counts] = await query(
    `SELECT
      COUNT(CASE WHEN DATE(r.start_time) = :metric_date THEN 1 END) AS start_count,
      COUNT(CASE WHEN DATE(r.end_time) = :metric_date THEN 1 END) AS stop_count
     FROM device_runtime_report r
     INNER JOIN devices d ON d.id = r.device_id
     WHERE d.organization_id = :organization_id
       AND (DATE(r.start_time) = :metric_date OR DATE(r.end_time) = :metric_date)`,
    {
      organization_id: organizationId,
      metric_date: metricDate,
    },
  );
  const totalStartCount = counts ? Number(counts.start_count || 0) : 0;
  const totalStopCount = counts ? Number(counts.stop_count || 0) : 0;

  // 3. Fetch device logs to calculate the average running power for each device on this date
  const logs = await query(
    `SELECT
      dl.device_id AS deviceId,
      dl.status,
      dl.voltage_r, dl.voltage_y, dl.voltage_b,
      dl.current_r, dl.current_y, dl.current_b,
      d.power_factor
    FROM device_logs dl
    INNER JOIN devices d ON d.id = dl.device_id
    WHERE d.organization_id = :organization_id
      AND DATE(dl.last_updated) = :metric_date`,
    {
      organization_id: organizationId,
      metric_date: metricDate,
    },
  );

  const devicePowerKwSum = new Map(); // deviceId -> sum of calcRowPowerKw
  const devicePowerKwCount = new Map(); // deviceId -> count of running logs

  for (const row of logs) {
    const status = String(row.status ?? 'offline').toLowerCase();
    if (isRunningStatus(status)) {
      const powerKw = calcRowPowerKw({
        voltage_r: row.voltage_r,
        voltage_y: row.voltage_y,
        voltage_b: row.voltage_b,
        current_r: row.current_r,
        current_y: row.current_y,
        current_b: row.current_b,
        power_factor: row.power_factor,
      });
      const currentSum = devicePowerKwSum.get(row.deviceId) || 0;
      const currentCount = devicePowerKwCount.get(row.deviceId) || 0;

      devicePowerKwSum.set(row.deviceId, currentSum + powerKw);
      devicePowerKwCount.set(row.deviceId, currentCount + 1);
    }
  }

  // Calculate power consumption per device and sum it up
  let totalPowerKwh = 0;
  const deviceIds = new Set([
    ...deviceRuntimeMap.keys(),
    ...devicePowerKwSum.keys(),
  ]);

  for (const deviceId of deviceIds) {
    const runtimeHrs = deviceRuntimeMap.get(deviceId) || 0;
    const powerSum = devicePowerKwSum.get(deviceId) || 0;
    const powerCount = devicePowerKwCount.get(deviceId) || 0;

    let avgPowerKw = 0;
    if (powerCount > 0) {
      avgPowerKw = powerSum / powerCount;
    } else {
      // Fallback: if there are no running logs, try to estimate average power from any logs of this device
      const deviceLogs = logs.filter(r => r.deviceId === deviceId);
      if (deviceLogs.length > 0) {
        const allPowers = deviceLogs.map(r => calcRowPowerKw({
          voltage_r: r.voltage_r,
          voltage_y: r.voltage_y,
          voltage_b: r.voltage_b,
          current_r: r.current_r,
          current_y: r.current_y,
          current_b: r.current_b,
          power_factor: r.power_factor,
        }));
        avgPowerKw = allPowers.reduce((sum, p) => sum + p, 0) / allPowers.length;
      }
    }

    totalPowerKwh += avgPowerKw * runtimeHrs;
  }

  // Convert totalRuntimeSeconds (decimal hours) to HH.MM format (e.g. 12 hours 2 minutes -> 12.02)
  const finalHrs = Math.floor(totalRuntimeSeconds / 3600);
  const finalMins = Math.floor((totalRuntimeSeconds % 3600) / 60);
  const hhMmRuntime = finalHrs + (finalMins / 100);

  // 3. Upsert to daily_metrics
  await query(
    `INSERT INTO daily_metrics (
      organization_id, metric_date, power_kwh, runtime_hours, start_count, stop_count
    ) VALUES (
      :organization_id, :metric_date, :power_kwh, :runtime_hours, :start_count, :stop_count
    )
    ON DUPLICATE KEY UPDATE
      power_kwh = VALUES(power_kwh),
      runtime_hours = VALUES(runtime_hours),
      start_count = VALUES(start_count),
      stop_count = VALUES(stop_count),
      updated_at = CURRENT_TIMESTAMP`,
    {
      organization_id: organizationId,
      metric_date: metricDate,
      power_kwh: round2(totalPowerKwh),
      runtime_hours: round2(hhMmRuntime),
      start_count: totalStartCount,
      stop_count: totalStopCount,
    },
  );

  return {
    organizationId,
    metricDate,
    powerKwh: round2(totalPowerKwh),
    runtimeHours: round2(hhMmRuntime),
    startCount: totalStartCount,
    stopCount: totalStopCount,
  };
}

async function rollupAllOrganizationsForDate(metricDate) {
  const orgRows = await query(
    `SELECT DISTINCT organization_id AS organizationId
     FROM devices
     ORDER BY organization_id ASC`,
  );

  const results = [];
  for (const row of orgRows) {
    results.push(await rollupOrganizationDay(row.organizationId, metricDate));
  }
  return results;
}

async function rollupTodayForAllOrganizations() {
  const today = new Date();
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);

  const todayStr = formatLocalDateOnly(today);
  const yesterdayStr = formatLocalDateOnly(yesterday);

  await rollupAllOrganizationsForDate(yesterdayStr);
  return rollupAllOrganizationsForDate(todayStr);
}

function formatChartLabel(metricDate) {
  const date = new Date(`${metricDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) {
    return metricDate;
  }
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function toDateKey(value, fallback = formatLocalDateOnly(new Date())) {
  if (value == null || value === '') {
    return fallback;
  }

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      return fallback;
    }
    return formatLocalDateOnly(value);
  }

  const s = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return s;
  }

  const parsed = new Date(s);
  if (Number.isNaN(parsed.getTime())) {
    return fallback;
  }
  return formatLocalDateOnly(parsed);
}

async function listDailyMetrics(organizationId, days = 7) {
  const safeDays = Math.min(31, Math.max(1, Number(days) || 7));
  const [anchorRow] = await query(
    `SELECT
      COALESCE(
        (
          SELECT MAX(CASE WHEN dm.metric_date >= DATE_SUB(CURDATE(), INTERVAL :interval_days DAY) THEN dm.metric_date END)
          FROM daily_metrics dm
          WHERE dm.organization_id = :organization_id
        ),
        (
          SELECT MAX(dm.metric_date)
          FROM daily_metrics dm
          WHERE dm.organization_id = :organization_id
        ),
        (
          SELECT MAX(DATE(dl.last_updated))
          FROM device_logs dl
          INNER JOIN devices d ON d.id = dl.device_id
          WHERE d.organization_id = :organization_id
        ),
        CURDATE()
      ) AS anchorDate
    FROM DUAL`,
    { organization_id: organizationId, interval_days: safeDays - 1 },
  );

  const anchorDate = toDateKey(anchorRow?.anchorDate);

  // Generate the list of dates in the range
  const dates = [];
  const anchor = new Date(`${anchorDate}T12:00:00`);
  for (let i = safeDays - 1; i >= 0; i -= 1) {
    const date = new Date(anchor);
    date.setHours(12, 0, 0, 0);
    date.setDate(anchor.getDate() - i);
    dates.push(formatLocalDateOnly(date));
  }

  // Always roll up today to keep live metrics up-to-date
  const todayKey = formatLocalDateOnly(new Date());
  if (dates.includes(todayKey)) {
    try {
      await rollupOrganizationDay(organizationId, todayKey);
    } catch (err) {
      console.error('[listDailyMetrics] Failed to rollup today on-the-fly:', err.message);
    }
  }

  // Query existing metrics for the range
  let rows = await query(
    `SELECT
      metric_date AS metricDate,
      power_kwh AS powerKwh,
      runtime_hours AS runtimeHours,
      start_count AS startCount,
      stop_count AS stopCount
    FROM daily_metrics
    WHERE organization_id = :organization_id
      AND metric_date BETWEEN DATE_SUB(:anchor_date, INTERVAL :interval_days DAY) AND :anchor_date
    ORDER BY metric_date ASC`,
    {
      organization_id: organizationId,
      anchor_date: anchorDate,
      interval_days: safeDays - 1,
    },
  );

  const existingDates = new Set(rows.map(r => formatLocalDateOnly(r.metricDate)));

  // For any missing dates in the range, perform rollup on-the-fly (self-healing)
  let missingCount = 0;
  for (const dateStr of dates) {
    if (dateStr !== todayKey && !existingDates.has(dateStr)) {
      try {
        await rollupOrganizationDay(organizationId, dateStr);
        missingCount += 1;
      } catch (err) {
        console.error(`[listDailyMetrics] Failed to rollup missing date ${dateStr}:`, err.message);
      }
    }
  }

  // If any missing date was rolled up, re-query the metrics
  if (missingCount > 0) {
    rows = await query(
      `SELECT
        metric_date AS metricDate,
        power_kwh AS powerKwh,
        runtime_hours AS runtimeHours,
        start_count AS startCount,
        stop_count AS stopCount
      FROM daily_metrics
      WHERE organization_id = :organization_id
        AND metric_date BETWEEN DATE_SUB(:anchor_date, INTERVAL :interval_days DAY) AND :anchor_date
      ORDER BY metric_date ASC`,
      {
        organization_id: organizationId,
        anchor_date: anchorDate,
        interval_days: safeDays - 1,
      },
    );
  }

  const byDate = new Map(rows.map(row => [toDateKey(row.metricDate), row]));
  const points = [];

  for (const key of dates) {
    const row = byDate.get(key);
    points.push({
      date: key,
      label: formatChartLabel(key),
      powerKwh: row ? Number(row.powerKwh) : 0,
      runtimeHours: row ? Number(row.runtimeHours) : 0,
      startCount: row ? Number(row.startCount) : 0,
      stopCount: row ? Number(row.stopCount) : 0,
    });
  }

  const todayRow = byDate.get(todayKey) ?? byDate.get(anchorDate);

  return {
    days: safeDays,
    points,
    today: {
      powerKwh: todayRow ? Number(todayRow.powerKwh) : 0,
      runtimeHours: todayRow ? Number(todayRow.runtimeHours) : 0,
      startCount: todayRow ? Number(todayRow.startCount) : 0,
      stopCount: todayRow ? Number(todayRow.stopCount) : 0,
    },
  };
}

module.exports = {
  rollupOrganizationDay,
  rollupAllOrganizationsForDate,
  rollupTodayForAllOrganizations,
  listDailyMetrics,
  formatDateOnly,
};
