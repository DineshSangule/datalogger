#!/usr/bin/env node
/**
 * Standalone mock data generator for PHMC (no backend src/ imports).
 *
 * Configure variables below, ensure .env has DB_* settings, then:
 *   node mock.js
 */
const path = require('path');
const mysql = require('mysql2/promise');

require('dotenv').config({ path: path.join(__dirname, '.env') });

// ——— Configuration ———

/** `devices.id` — mock data is inserted only for this device */
const DEVICE_ID = 10;

const FROM_DATE = '2026-01-01';
const TO_DATE = '2026-05-19';

/** When true, deletes existing device_logs in the date range for this device first. */
const CLEAR_EXISTING_IN_RANGE = true;

/** When true, updates this device's schedule JSON from SCHEDULE_SLOTS. */
const UPDATE_DEVICE_SCHEDULE = true;

/** When true, recomputes daily_metrics for the device's organization. */
const ROLLUP_DAILY_METRICS = true;

const BUCKET_MINUTES = 15;

const SCHEDULE_SLOTS = [
  {
    id: 1,
    from_date: '2026-01-01',
    to_date: '2026-03-19',
    daily_start_time: '06:00',
    daily_end_time: '10:00',
  },
  {
    id: 1,
    from_date: '2026-03-20',
    to_date: '2026-03-31',
    daily_start_time: '09:00',
    daily_end_time: '11:00',
  },
  {
    id: 2,
    from_date: '2026-04-01',
    to_date: '2026-04-30',
    daily_start_time: '12:00',
    daily_end_time: '14:00',
  },
  {
    id: 2,
    from_date: '2026-05-01',
    to_date: '2026-05-19',
    daily_start_time: '15:00',
    daily_end_time: '17:00',
  },
  {
    id: 2,
    from_date: '2026-01-01',
    to_date: '2026-01-23',
    daily_start_time: '17:00',
    daily_end_time: '21:00',
  },
  {
    id: 3,
    from_date: '2026-01-24',
    to_date: '2026-03-11',
    daily_start_time: '17:00',
    daily_end_time: '21:00',
  },
  {
    id: 4,
    from_date: '2026-03-12',
    to_date: '2026-05-19',
    daily_start_time: '19:00',
    daily_end_time: '23:00',
  },
];

const POWER_ON_VOLTAGE_RANGE = { min: 230, max: 240 };
const POWER_ON_CURRENT_RANGE = { min: 2, max: 6 };
const POWER_OFF_VOLTAGE_RANGE = { min: 230, max: 240 };
const POWER_OFF_CURRENT_RANGE = { min: 0, max: 0 };

// ——— Database (self-contained) ———

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'phmc',
  waitForConnections: true,
  connectionLimit: 5,
  namedPlaceholders: true,
});

async function query(sql, params) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

// ——— Power factor (inline, matches backend util) ———

const PF_MIN = 0.85;
const PF_MAX = 0.95;

function round2(value) {
  return Math.round(Number(value) * 100) / 100;
}

function hashUnit(seed) {
  const text = String(seed ?? '');
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  }
  return (hash % 10_000) / 10_000;
}

function resolvePowerFactor(stored, deviceKey = '') {
  const n = Number(stored);

  if (Number.isFinite(n) && n >= 0.5 && n <= 1) {
    return round2(Math.min(PF_MAX, Math.max(PF_MIN, n)));
  }

  if (Number.isFinite(n) && n > 1 && n <= 10) {
    return round2(Math.min(PF_MAX, Math.max(PF_MIN, n / 10)));
  }

  if (n === 8.5 || !Number.isFinite(n)) {
    const unit = hashUnit(deviceKey);
    return round2(PF_MIN + unit * (PF_MAX - PF_MIN));
  }

  const unit = hashUnit(`${deviceKey}:${n}`);
  return round2(PF_MIN + unit * (PF_MAX - PF_MIN));
}

// ——— Helpers ———

const BUCKET_HOURS = 15 / 60;

function randomBetween(min, max, decimals = 1) {
  const value = min + Math.random() * (max - min);
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function hhMmToMinutes(hhMm) {
  const [h, m] = String(hhMm).split(':').map(Number);
  return h * 60 + m;
}

function formatDateOnly(date) {
  const y = date.getFullYear();
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${mo}-${d}`;
}

function formatDateTime(date) {
  const y = date.getFullYear();
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const h = String(date.getHours()).padStart(2, '0');
  const mi = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  return `${y}-${mo}-${d} ${h}:${mi}:${s}`;
}

function isMinuteInWindow(nowMin, fromMin, toMin) {
  if (fromMin === toMin) {
    return false;
  }
  if (fromMin < toMin) {
    return nowMin >= fromMin && nowMin <= toMin;
  }
  return nowMin >= fromMin || nowMin <= toMin;
}

function isInScheduleWindow(dateStr, hour, minute) {
  const nowMin = hour * 60 + minute;

  for (const slot of SCHEDULE_SLOTS) {
    if (dateStr < slot.from_date || dateStr > slot.to_date) {
      continue;
    }
    const fromMin = hhMmToMinutes(slot.daily_start_time);
    const toMin = hhMmToMinutes(slot.daily_end_time);
    if (isMinuteInWindow(nowMin, fromMin, toMin)) {
      return true;
    }
  }

  return false;
}

function buildDeviceScheduleJson() {
  const slots = SCHEDULE_SLOTS.map(slot => ({
    id: slot.id,
    enabled: true,
    from: slot.daily_start_time,
    to: slot.daily_end_time,
  }));

  return {
    enabled: true,
    isRunning: false,
    name: 'Mock irrigation schedule',
    startTime: slots[0]?.from ?? '06:00',
    endTime: slots[0]?.to ?? '18:00',
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    slots,
  };
}

function generatePhaseReadings(running) {
  const vRange = running ? POWER_ON_VOLTAGE_RANGE : POWER_OFF_VOLTAGE_RANGE;
  const cRange = running ? POWER_ON_CURRENT_RANGE : POWER_OFF_CURRENT_RANGE;

  const voltage = randomBetween(vRange.min, vRange.max);
  const current = randomBetween(cRange.min, cRange.max);

  const spread = running ? 0.03 : 0;
  return {
    voltage_r: randomBetween(voltage * (1 - spread), voltage * (1 + spread)),
    voltage_y: randomBetween(voltage * (1 - spread), voltage * (1 + spread)),
    voltage_b: randomBetween(voltage * (1 - spread), voltage * (1 + spread)),
    current_r: randomBetween(current * (1 - spread), current * (1 + spread)),
    current_y: randomBetween(current * (1 - spread), current * (1 + spread)),
    current_b: randomBetween(current * (1 - spread), current * (1 + spread)),
  };
}

function* iterateBuckets(fromDateStr, toDateStr) {
  const start = new Date(`${fromDateStr}T00:00:00`);
  const end = new Date(`${toDateStr}T23:59:59`);
  const cursor = new Date(start);

  while (cursor <= end) {
    yield new Date(cursor);
    cursor.setMinutes(cursor.getMinutes() + BUCKET_MINUTES);
  }
}

function buildLogRows(device) {
  const rows = [];

  for (const bucket of iterateBuckets(FROM_DATE, TO_DATE)) {
    const dateStr = formatDateOnly(bucket);
    const running = isInScheduleWindow(dateStr, bucket.getHours(), bucket.getMinutes());
    const phases = generatePhaseReadings(running);

    rows.push({
      device_id: device.id,
      ...phases,
      status: running ? 'running' : 'stopped',
      fault: JSON.stringify(Array.from({ length: 20 }, () => 0)),
      last_updated: formatDateTime(bucket),
    });
  }

  return rows;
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

async function getDevice(deviceId) {
  const rows = await query(
    `SELECT id, external_id, organization_id, power_factor
     FROM devices
     WHERE id = :id
     LIMIT 1`,
    { id: deviceId },
  );
  return rows[0] ?? null;
}

async function clearExistingLogs(deviceId) {
  const [result] = await pool.execute(
    `DELETE FROM device_logs
     WHERE device_id = :device_id
       AND last_updated >= :from_at
       AND last_updated <= :to_at`,
    {
      device_id: deviceId,
      from_at: `${FROM_DATE} 00:00:00`,
      to_at: `${TO_DATE} 23:59:59`,
    },
  );
  return result.affectedRows ?? 0;
}

async function updateDeviceSchedule(deviceId) {
  const scheduleJson = JSON.stringify(buildDeviceScheduleJson());
  await query(
    `UPDATE devices SET schedule = :schedule, updated_at = CURRENT_TIMESTAMP WHERE id = :id`,
    { schedule: scheduleJson, id: deviceId },
  );
}

async function insertLogRows(rows) {
  const BATCH = 200;
  let inserted = 0;

  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH);
    const values = [];
    const params = {};

    batch.forEach((row, index) => {
      const p = `${index}`;
      values.push(
        `(:device_id_${p}, :voltage_r_${p}, :voltage_y_${p}, :voltage_b_${p}, :current_r_${p}, :current_y_${p}, :current_b_${p}, :status_${p}, :fault_${p}, :last_updated_${p})`,
      );
      params[`device_id_${p}`] = row.device_id;
      params[`voltage_r_${p}`] = row.voltage_r;
      params[`voltage_y_${p}`] = row.voltage_y;
      params[`voltage_b_${p}`] = row.voltage_b;
      params[`current_r_${p}`] = row.current_r;
      params[`current_y_${p}`] = row.current_y;
      params[`current_b_${p}`] = row.current_b;
      params[`status_${p}`] = row.status;
      params[`fault_${p}`] = row.fault;
      params[`last_updated_${p}`] = row.last_updated;
    });

    await query(
      `INSERT INTO device_logs (
        device_id, voltage_r, voltage_y, voltage_b,
        current_r, current_y, current_b, status, fault, last_updated
      ) VALUES ${values.join(', ')}`,
      params,
    );

    inserted += batch.length;
  }

  return inserted;
}

async function rollupOrganizationDay(organizationId, metricDate) {
  const rows = await query(
    `SELECT
      dl.device_id,
      dl.status,
      dl.voltage_r, dl.voltage_y, dl.voltage_b,
      dl.current_r, dl.current_y, dl.current_b,
      dl.last_updated,
      d.power_factor
    FROM device_logs dl
    INNER JOIN devices d ON d.id = dl.device_id
    WHERE d.organization_id = :organization_id
      AND DATE(dl.last_updated) = :metric_date
    ORDER BY dl.device_id ASC, dl.last_updated ASC`,
    { organization_id: organizationId, metric_date: metricDate },
  );

  let powerKwh = 0;
  let runtimeHours = 0;
  let startCount = 0;
  let stopCount = 0;
  const lastStatusByDevice = new Map();

  for (const row of rows) {
    const status = String(row.status ?? 'offline').toLowerCase();
    const prev = lastStatusByDevice.get(row.device_id);

    if (prev != null) {
      if (prev !== 'running' && status === 'running') {
        startCount += 1;
      }
      if (prev === 'running' && status !== 'running') {
        stopCount += 1;
      }
    }

    lastStatusByDevice.set(row.device_id, status);

    if (isRunningStatus(status)) {
      runtimeHours += BUCKET_HOURS;
      powerKwh += calcRowPowerKw(row) * BUCKET_HOURS;
    }
  }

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
      power_kwh: round2(powerKwh),
      runtime_hours: round2(runtimeHours),
      start_count: startCount,
      stop_count: stopCount,
    },
  );
}

async function rollupDailyMetrics(organizationId) {
  const days = [];
  const start = new Date(`${FROM_DATE}T12:00:00`);
  const end = new Date(`${TO_DATE}T12:00:00`);

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    days.push(formatDateOnly(d));
  }

  for (const day of days) {
    await rollupOrganizationDay(organizationId, day);
  }
}

async function main() {
  if (!Number.isInteger(DEVICE_ID) || DEVICE_ID < 1) {
    console.error('[mock] Set DEVICE_ID to a valid devices.id (positive integer).');
    process.exit(1);
  }

  console.log('[mock] PHMC mock data generator (standalone)');
  console.log(`[mock] device_id: ${DEVICE_ID}`);
  console.log(`[mock] Range: ${FROM_DATE} → ${TO_DATE}, bucket: ${BUCKET_MINUTES} min`);

  const device = await getDevice(DEVICE_ID);
  if (!device) {
    console.error(`[mock] No device with id=${DEVICE_ID}. Check DEVICE_ID in mock.js.`);
    process.exit(1);
  }

  console.log(`[mock] Device: ${device.external_id} (org ${device.organization_id})`);

  if (UPDATE_DEVICE_SCHEDULE) {
    await updateDeviceSchedule(device.id);
    console.log('[mock] Updated device schedule JSON');
  }

  if (CLEAR_EXISTING_IN_RANGE) {
    const deleted = await clearExistingLogs(device.id);
    console.log(`[mock] Cleared ${deleted} existing log row(s) in range`);
  }

  const rows = buildLogRows(device);
  console.log(`[mock] Generated ${rows.length} log row(s)`);

  const sample = rows.find(r => r.status === 'running');
  if (sample) {
    const pf = resolvePowerFactor(device.power_factor, device.id);
    const kw =
      ((sample.voltage_r * sample.current_r +
        sample.voltage_y * sample.current_y +
        sample.voltage_b * sample.current_b) *
        pf) /
      1000;
    console.log(
      `[mock] Sample running bucket @ ${sample.last_updated}: ~${kw.toFixed(1)} kW (PF ${pf})`,
    );
  }

  const inserted = await insertLogRows(rows);
  console.log(`[mock] Inserted ${inserted} device_logs row(s) for device_id=${DEVICE_ID}`);

  if (ROLLUP_DAILY_METRICS) {
    await rollupDailyMetrics(device.organization_id);
    console.log(`[mock] Rolled up daily_metrics for organization ${device.organization_id}`);
  }

  await pool.end();
  console.log('[mock] Done');
}

main().catch(err => {
  console.error('[mock] Failed:', err);
  process.exit(1);
});
