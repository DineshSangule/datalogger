const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

async function main() {
  const fileArg = process.argv[2];
  if (!fileArg) {
    console.error('Usage: node scripts/run-sql.js <sql-file>');
    process.exit(1);
  }

  const sqlPath = path.isAbsolute(fileArg)
    ? fileArg
    : path.join(__dirname, '..', fileArg);
  const sql = fs.readFileSync(sqlPath, 'utf8');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  });

  await connection.query(sql);
  await connection.end();
  console.log(`Executed ${sqlPath}`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
