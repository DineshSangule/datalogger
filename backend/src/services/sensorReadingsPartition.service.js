const env = require('../config/env');
const { pool, queryOne } = require('../db/pool');

const PARTITION_NAME_RE = /^p\d{6}$/;

function formatYmd(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getNextMonthPartitionSpec(fromDate = new Date()) {
  const year = fromDate.getFullYear();
  const month = fromDate.getMonth();
  const nextMonthStart = new Date(year, month + 1, 1);
  const monthAfterNextStart = new Date(year, month + 2, 1);

  const partitionYear = nextMonthStart.getFullYear();
  const partitionMonth = nextMonthStart.getMonth() + 1;
  const partitionName = `p${partitionYear}${String(partitionMonth).padStart(2, '0')}`;

  return {
    partitionName,
    lessThan: formatYmd(monthAfterNextStart),
    targetMonth: `${partitionYear}-${String(partitionMonth).padStart(2, '0')}`,
  };
}

async function readingsTableExists() {
  const row = await queryOne(
    `SELECT 1 AS ok
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = :schema
       AND TABLE_NAME = 'sensor_readings'
     LIMIT 1`,
    { schema: env.db.database },
  );
  return Boolean(row);
}

async function partitionExists(partitionName) {
  if (!PARTITION_NAME_RE.test(partitionName)) {
    return false;
  }

  const row = await queryOne(
    `SELECT PARTITION_NAME AS name
     FROM information_schema.PARTITIONS
     WHERE TABLE_SCHEMA = :schema
       AND TABLE_NAME = 'sensor_readings'
       AND PARTITION_NAME = :name
     LIMIT 1`,
    { schema: env.db.database, name: partitionName },
  );

  return Boolean(row);
}

async function createPartition(partitionName, lessThan) {
  if (!PARTITION_NAME_RE.test(partitionName)) {
    throw new Error(`Invalid partition name: ${partitionName}`);
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(lessThan)) {
    throw new Error(`Invalid partition boundary date: ${lessThan}`);
  }

  const sql = `ALTER TABLE sensor_readings REORGANIZE PARTITION pmax INTO (
    PARTITION ${partitionName} VALUES LESS THAN (TO_DAYS('${lessThan}')),
    PARTITION pmax VALUES LESS THAN MAXVALUE
  )`;

  await pool.query(sql);
}

async function ensureNextMonthPartition(fromDate = new Date()) {
  const spec = getNextMonthPartitionSpec(fromDate);

  if (!(await readingsTableExists())) {
    return {
      ...spec,
      created: false,
      skipped: 'sensor_readings table does not exist',
    };
  }

  if (await partitionExists(spec.partitionName)) {
    return { ...spec, created: false };
  }

  await createPartition(spec.partitionName, spec.lessThan);
  return { ...spec, created: true };
}

module.exports = {
  getNextMonthPartitionSpec,
  readingsTableExists,
  partitionExists,
  ensureNextMonthPartition,
};
