/**
 * Reads migrate.csv and writes migrate.sql with INSERT statements for devices.
 *
 * Usage: node magrate.js
 */

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const CSV_PATH = path.join(ROOT, 'devices.csv');
const SQL_PATH = path.join(ROOT, 'devices.sql');
const ORGANIZATION_ID = 1;

const CSV_COLUMNS = [
  'id',
  'uuid',
  'alert_mode',
  'mobile',
  'email',
  'exp_date',
  'registered_date',
  'version',
  'model',
  'lat',
  'lng',
  'user_id',
  'name',
  'area',
  'flow_multiplier',
  'pondpilot_enable',
  'underload_limit',
  'birdgun_enable',
  'birdgun_config',
  'call_enable',
  'call_config',
  'call_count',
  'msg_count',
];

const INSERT_COLUMNS = [
  'organization_id',
  'external_id',
  'hwid',
  'name',
  'area',
  'latitude',
  'longitude',
  'service_expire',
  'flow_multiplier',
  'power_factor',
  'running_status',
  'online_status',
  'params',
  'analog_limits',
  'schedule',
  'phases',
  'created_at',
  'updated_at',
];

function parseCsv(content) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i += 1) {
    const char = content[i];
    const next = content[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || (char === '\r' && next === '\n')) {
      row.push(field);
      field = '';
      if (row.some(cell => cell.trim() !== '')) {
        rows.push(row);
      }
      row = [];
      if (char === '\r') {
        i += 1;
      }
    } else if (char !== '\r') {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some(cell => cell.trim() !== '')) {
      rows.push(row);
    }
  }

  return rows;
}

function rowsToObjects(rows) {
  if (rows.length === 0) {
    return [];
  }

  const header = rows[0].map(h => h.trim().replace(/^\uFEFF/, ''));
  const hasHeader = header.every((col, index) => col === CSV_COLUMNS[index]);
  const startIndex = hasHeader ? 1 : 0;

  return rows.slice(startIndex).map(cells => {
    const record = {};
    CSV_COLUMNS.forEach((col, index) => {
      record[col] = (cells[index] ?? '').trim();
    });
    return record;
  });
}

function sqlEscape(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/'/g, "''");
}

function sqlString(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    return 'NULL';
  }
  return `'${sqlEscape(trimmed)}'`;
}

function sqlDate(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    return 'NULL';
  }

  const dateOnly = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  if (dateOnly) {
    return `'${dateOnly[1]}'`;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return 'NULL';
  }

  const y = parsed.getFullYear();
  const mo = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `'${y}-${mo}-${d}'`;
}

function sqlDateTime(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    return 'NULL';
  }

  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/);
  if (match) {
    return `'${match[1]} ${match[2]}'`;
  }

  const dateOnly = trimmed.match(/^(\d{4}-\d{2}-\d{2})$/);
  if (dateOnly) {
    return `'${dateOnly[1]} 00:00:00'`;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return 'NULL';
  }

  const y = parsed.getFullYear();
  const mo = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  const h = String(parsed.getHours()).padStart(2, '0');
  const mi = String(parsed.getMinutes()).padStart(2, '0');
  const s = String(parsed.getSeconds()).padStart(2, '0');
  return `'${y}-${mo}-${d} ${h}:${mi}:${s}'`;
}

function sqlNumber(value, fallback) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    return fallback;
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return fallback;
  }
  return String(num);
}

function sqlFlowMultiplier(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    return '1.00';
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return '1.00';
  }
  return num.toFixed(2);
}

function normalizeHwid(uuid) {
  const raw = String(uuid ?? '').replace(/-/g, '').trim().toLowerCase();
  if (!raw) {
    return '';
  }
  if (raw.length === 32) {
    return raw;
  }
  if (raw.length > 32) {
    return raw.slice(0, 32);
  }
  return raw.padEnd(32, '0');
}

function randomPowerFactor() {
  const value = 0.85 + Math.random() * 0.1;
  return (Math.round(value * 10) / 10).toFixed(1);
}

function mapRow(csvRow) {
  const externalId = String(csvRow.id ?? '').trim();
  const hwid = normalizeHwid(csvRow.uuid);
  const registeredAt = sqlDateTime(csvRow.registered_date);

  return [
    ORGANIZATION_ID,
    sqlString(externalId),
    sqlString(hwid),
    sqlString(csvRow.name || `Device ${externalId}`),
    sqlString(csvRow.area || ''),
    sqlNumber(csvRow.lat, '0'),
    sqlNumber(csvRow.lng, '0'),
    sqlDate(csvRow.exp_date),
    sqlFlowMultiplier(csvRow.flow_multiplier),
    randomPowerFactor(),
    "'stopped'",
    "'offline'",
    'CAST(\'{}\' AS JSON)',
    'CAST(\'[]\' AS JSON)',
    'NULL',
    'NULL',
    registeredAt,
    registeredAt,
  ];
}

function buildInsert(values) {
  return `INSERT INTO devices (${INSERT_COLUMNS.join(', ')}) VALUES (${values.join(', ')});`;
}

function main() {
  if (!fs.existsSync(CSV_PATH)) {
    console.error(`Missing ${CSV_PATH}`);
    process.exit(1);
  }

  const content = fs.readFileSync(CSV_PATH, 'utf8');
  const rows = parseCsv(content);
  const records = rowsToObjects(rows);

  if (records.length === 0) {
    console.error('No data rows found in migrate.csv');
    process.exit(1);
  }

  const lines = [
    '-- Generated by magrate.js',
    '-- Source: migrate.csv',
    'USE phmc;',
    '',
  ];

  let skipped = 0;

  for (const record of records) {
    const externalId = String(record.id ?? '').trim();
    const hwid = normalizeHwid(record.uuid);

    if (!externalId || !hwid) {
      skipped += 1;
      continue;
    }

    lines.push(buildInsert(mapRow(record)));
  }

  fs.writeFileSync(SQL_PATH, `${lines.join('\n')}\n`, 'utf8');

  console.log(`Wrote ${lines.length - 4} INSERT(s) to ${SQL_PATH}`);
  if (skipped > 0) {
    console.log(`Skipped ${skipped} row(s) missing id or uuid`);
  }
}

main();
