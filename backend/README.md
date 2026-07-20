# Datalogger Backend API

Node.js REST API for the Datalogger gateway and Modbus sensor telemetry system.

# Start
```bash
cd backend
cp .env.example .env
npm install
npm run db:schema
npm run db:seed
npm run dev
```

## Stack

- **Express** — HTTP server
- **mysql2** — MySQL (plain SQL connection pool, named placeholders)
- **Redis** — JWT token session management, live sensor readings cache, rate limiting
- **jsonwebtoken** — authentication
- **express-validator** — request validation
- **mqtt** — subscribe to gateway telemetry data streams
- **node-cron** — persist live cached data from Redis to MySQL table partitions, daily rollups, monthly partitions check
- **helmet**, **cors**, **morgan**, **dotenv**

Passwords are stored and compared as **plain text** (per project requirement).

## Setup

1. Copy environment file:
   ```bash
   cp .env.example .env
   ```
2. Configure credentials in `.env` (MySQL, Redis, MQTT).
3. Build the database structure and seeds:
   ```bash
   npm run db:schema
   npm run db:seed
   ```
4. Run in development mode:
   ```bash
   npm run dev
   ```

## MQTT Telemetry Pipeline

For each **data** message on `datalogger/<hwid>/data`, the payload is matched to gateway and sensor Modbus records. Redis keys:
- `dl:live:<hwid>` stores the live gateway data snapshot (15-minute TTL).
- `dl:sensor:<sensorId>:last` stores the last reading value per sensor (15-minute TTL).
- The `saveLiveData.cron.js` background scheduler scans these snapshots every 15 minutes and flushes the data records to the partitioned `sensor_readings` table in MySQL.
