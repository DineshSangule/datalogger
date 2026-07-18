/**
 * Script to run a SQL file against the configured database.
 * Usage: node scripts/run-sql.js sql/schema.sql
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const sqlFile = process.argv[2];
if (!sqlFile) {
  console.error('Usage: node scripts/run-sql.js <path-to-sql-file>');
  process.exit(1);
}

const filePath = path.resolve(__dirname, '..', sqlFile);
if (!fs.existsSync(filePath)) {
  console.error(`SQL file not found: ${filePath}`);
  process.exit(1);
}

const sql = fs.readFileSync(filePath, 'utf8');

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  });

  console.log(`Running: ${sqlFile}`);
  await conn.query(sql);
  console.log('Done!');
  await conn.end();
}

main().catch(err => {
  console.error('SQL run failed:', err.message);
  process.exit(1);
});
