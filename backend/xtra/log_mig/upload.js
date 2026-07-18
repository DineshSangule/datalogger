/* eslint-disable no-console */
const fs = require('node:fs');
const path = require('node:path');

const INPUT_FILE = process.argv[2] || path.join(__dirname, 'data.csv');
const OUTPUT_DIR = process.argv[3] || path.join(__dirname, 'sql_out');
const DEVICES_FILE = process.argv[4] || path.join(__dirname, 'devices.json');
const TABLE_NAME = 'device_logs';
const BATCH_SIZE = 1000;
const QUERIES_PER_FILE = 10;
const FAULT_REGISTER_SIZE = 20;

function main() {
  if (!fs.existsSync(INPUT_FILE)) {
    throw new Error(`CSV file not found: ${INPUT_FILE}`);
  }
  if (!fs.existsSync(DEVICES_FILE)) {
    throw new Error(`Devices JSON file not found: ${DEVICES_FILE}`);
  }

  const csvText = fs.readFileSync(INPUT_FILE, 'utf8');
  const allRecords = parseCsv(csvText);
  if (allRecords.length === 0) {
    throw new Error('CSV has no data rows.');
  }

  const hwidToDeviceId = buildDeviceLookup(DEVICES_FILE);
  const { mappedRecords, skippedRows } = mapRowsWithDeviceId(allRecords, hwidToDeviceId);
  const statements = buildInsertStatements(mappedRecords, BATCH_SIZE);
  const writtenFiles = writeStatementsToFiles(statements, OUTPUT_DIR, QUERIES_PER_FILE);

  console.log(`Total CSV rows: ${allRecords.length}`);
  console.log(`Mapped rows: ${mappedRecords.length}`);
  console.log(`Skipped rows (HWID not found): ${skippedRows}`);
  console.log(`Generated ${statements.length} INSERT statement(s) in ${writtenFiles.length} file(s).`);
  console.log(`Output directory: ${OUTPUT_DIR}`);
}

function writeStatementsToFiles(statements, outputDir, queriesPerFile) {
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  if (statements.length === 0) {
    return [];
  }

  const fileChunks = chunk(statements, queriesPerFile);
  const writtenFiles = [];

  for (let i = 0; i < fileChunks.length; i += 1) {
    const part = String(i + 1).padStart(4, '0');
    const filePath = path.join(outputDir, `device_logs_insert_${part}.sql`);
    fs.writeFileSync(filePath, `${fileChunks[i].join('\n\n')}\n`, 'utf8');
    writtenFiles.push(filePath);
  }

  return writtenFiles;
}

function parseCsv(csvText) {
  const lines = csvText
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return [];
  }

  const headers = parseCsvLine(lines[0]).map(h => h.trim());
  const rows = [];

  for (let i = 1; i < lines.length; i += 1) {
    const values = parseCsvLine(lines[i]);
    const row = {};
    for (let j = 0; j < headers.length; j += 1) {
      row[headers[j]] = values[j] ?? '';
    }
    rows.push(row);
  }

  return rows;
}

function parseCsvLine(line) {
  const values = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    const next = line[i + 1];

    if (ch === '"' && inQuotes && next === '"') {
      current += '"';
      i += 1;
      continue;
    }

    if (ch === '"') {
      inQuotes = !inQuotes;
      continue;
    }

    if (ch === ',' && !inQuotes) {
      values.push(current);
      current = '';
      continue;
    }

    current += ch;
  }

  values.push(current);
  return values;
}

function buildInsertStatements(records, batchSize) {
  if (records.length === 0) {
    return [];
  }

  const chunks = chunk(records, batchSize);

  return chunks.map(batch => {
    const valuesSql = batch.map(row => `  (${buildValueTuple(row)})`).join(',\n');
    return [
      `INSERT INTO ${TABLE_NAME} (`,
      '  device_id,',
      '  voltage_r, voltage_y, voltage_b,',
      '  current_r, current_y, current_b,',
      '  status, fault, last_updated',
      ') VALUES',
      `${valuesSql};`,
    ].join('\n');
  });
}

function buildValueTuple(row) {
  const deviceId = Number.parseInt(safeTrim(row.device_id), 10);
  const timestamp = safeTrim(row.timestamp);
  const statusValue = safeTrim(row.status);
  const faultRaw = safeTrim(row.fault);

  const voltageR = toDecimalSql(row.vr);
  const voltageY = toDecimalSql(row.vy);
  const voltageB = toDecimalSql(row.vb);
  const currentR = toDecimalSql(row.ir);
  const currentY = toDecimalSql(row.iy);
  const currentB = toDecimalSql(row.ib);
  const status = statusValue === '1' ? 'running' : 'stopped';
  const faultRegister = buildFaultRegisterFromLegacyText(faultRaw);
  const faultJsonSql = `'${escapeSql(JSON.stringify(faultRegister))}'`;
  const lastUpdatedSql = `'${escapeSql(timestamp)}'`;

  return [
    Number.isFinite(deviceId) ? String(deviceId) : 'NULL',
    voltageR,
    voltageY,
    voltageB,
    currentR,
    currentY,
    currentB,
    `'${status}'`,
    faultJsonSql,
    lastUpdatedSql,
  ].join(', ');
}

function buildDeviceLookup(devicesFilePath) {
  const raw = fs.readFileSync(devicesFilePath, 'utf8');
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error('devices.json must be an array');
  }

  const lookup = new Map();
  for (const item of parsed) {
    const hwid = safeTrim(item.hwid);
    const deviceId = Number.parseInt(safeTrim(item.device_id), 10);
    if (!hwid || !Number.isFinite(deviceId)) {
      continue;
    }
    lookup.set(hwid, deviceId);
  }

  return lookup;
}

function mapRowsWithDeviceId(records, hwidToDeviceId) {
  const mappedRecords = [];
  let skippedRows = 0;

  for (const row of records) {
    const hwid = safeTrim(row.uuid);
    const mappedDeviceId = hwidToDeviceId.get(hwid);
    if (!mappedDeviceId) {
      skippedRows += 1;
      continue;
    }

    mappedRecords.push({ ...row, device_id: String(mappedDeviceId) });
  }

  return { mappedRecords, skippedRows };
}

function buildFaultRegisterFromLegacyText(rawText) {
  const registers = Array.from({ length: FAULT_REGISTER_SIZE }, () => 0);
  const text = normalizeFaultText(rawText);
  if (!text || text === '_') {
    return registers;
  }

  const has = token => text.includes(token);

  if (has("under voltage fault in phase 'r'")) registers[0] = 1;
  if (has("over voltage fault in phase 'r'")) registers[0] = 2;
  if (has("under voltage fault in phase 'y'")) registers[1] = 1;
  if (has("over voltage fault in phase 'y'")) registers[1] = 2;
  if (has("under voltage fault in phase 'b'")) registers[2] = 1;
  if (has("over voltage fault in phase 'b'")) registers[2] = 2;

  if (has("under current fault in phase 'r'")) registers[3] = 1;
  if (has("over current fault in phase 'r'")) registers[3] = 2;
  if (has("under current fault in phase 'y'")) registers[4] = 1;
  if (has("over current fault in phase 'y'")) registers[4] = 2;
  if (has("under current fault in phase 'b'")) registers[5] = 1;
  if (has("over current fault in phase 'b'")) registers[5] = 2;

  if (has("imbalance voltage fault between phase 'r - y'")) registers[6] = 2;
  if (has("imbalance voltage fault between phase 'y - b'")) registers[7] = 2;
  if (has("imbalance current fault between phase 'b - r'")) registers[8] = 2;
  if (has("imbalance current fault between phase 'r - y'")) registers[9] = 2;
  if (has("imbalance current fault between phase 'y - b'")) registers[10] = 2;

  if (has("technical fault in phase 'r'")) registers[12] = 1;
  if (has("technical fault in phase 'y'")) registers[13] = 1;
  if (has("technical fault in phase 'b'")) registers[14] = 1;
  if (has('phase reverse fault')) registers[19] = 1;

  return registers;
}

function normalizeFaultText(value) {
  return safeTrim(value)
    .replaceAll('_', ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function toDecimalSql(value) {
  const n = Number.parseFloat(safeTrim(value) || '0');
  return Number.isFinite(n) ? n.toFixed(2) : '0.00';
}

function escapeSql(value) {
  return String(value).replaceAll('\\', '\\\\').replaceAll("'", "''");
}

function safeTrim(value) {
  return value == null ? '' : String(value).trim();
}

function chunk(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

main();
