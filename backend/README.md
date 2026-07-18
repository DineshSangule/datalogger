# PHMC Backend API

Node.js REST API for the PHMC water pump monitoring app.

# start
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
- **mysql2** — MySQL (plain SQL, no ORM)
- **Redis** — auth token cache, live telemetry cache (15 min TTL), rate limiting
- **jsonwebtoken** — authentication
- **express-validator** — request validation
- **mqtt** — subscribe to device telemetry and config topics
- **node-cron** — persist live data from Redis to `device_logs` every 15 minutes
- **helmet**, **cors**, **morgan**, **dotenv**

Passwords are stored and compared as **plain text** (per project requirement).

## Setup

1. Copy environment file:

```bash
cp .env.example .env
```

2. Install dependencies:

```bash
npm install
```

3. Create schema and seed data (MySQL must be running):

```bash
npm run db:schema
npm run db:seed
```

4. Start Redis, then start the API:

```bash
npm run dev
```

API base URL: `http://localhost:3000/api`

## Demo credentials

| Email           | Password  |
|-----------------|-----------|
| admin@phmc.io   | admin123  |

## Authentication

### Login

`POST /api/auth/login`

```json
{ "email": "admin@phmc.io", "password": "admin123" }
```

Response includes `token` — send as `Authorization: Bearer <token>` on protected routes.

### Logout

`POST /api/auth/logout` (requires Bearer token)

### Current user

`GET /api/auth/me`

## Resources

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/organizations` | List organizations |
| GET/POST/PUT/DELETE | `/api/organizations/:id` | Manage organization |
| GET | `/api/users?organizationId=1` | List users |
| GET/POST/PUT/DELETE | `/api/users/:id` | Manage user |
| GET | `/api/devices` | List devices (scoped to user's org) |
| GET/POST/PUT/DELETE | `/api/devices/:id` | Manage device (`id` = external_id e.g. `d1`) |

## Live telemetry (MQTT → Redis → MySQL)

When `MQTT_USERNAME` is set, the API connects to the broker and subscribes to:

- `vidani/mc/+/data`
- `vidani/mc/+/config`

For each **data** message on `vidani/mc/<imei>/data`, the imei is matched to `devices.hwid`. Redis key `phmc:last_updated:<imei>` stores `{ "last_updated": "YYYY-MM-DD HH:MM:SS", "data": <device JSON> }` with a **15-minute TTL**.

Every **15 minutes**, a cron job reads cached keys and inserts rows into **`device_logs`** (monthly partitions).

At **midnight** daily, another cron ensures the **next month’s** partition exists (splits `pmax` when missing).

```bash
npm run db:migrate-device-logs   # existing databases
npm run db:migrate-daily-metrics # dashboard daily rollups
```

After each live-data cron run, **`daily_metrics`** is recomputed per organization for the current day (power kWh, runtime hours, pump start/stop counts from `device_logs`).

### Mock historical data

Standalone script `mock.js` (no Express/server imports). Set **`DEVICE_ID`** (`devices.id`), date range, schedule slots, and power ranges at the top of the file, then:

```bash
node mock.js
# or
npm run mock
```

Requires `backend/.env` with `DB_*` settings. Inserts 15-minute `device_logs` for that device only; optionally clears existing rows in range, updates schedule JSON, and rolls up **`daily_metrics`**.

Configure MQTT in `.env` (see `.env.example`).

The Angular app also receives live pump data directly via MQTT in the browser.

## Rate limiting

Redis-backed counter per IP + route key (`ratelimit:*`). Configure via `RATE_LIMIT_WINDOW_MS` and `RATE_LIMIT_MAX`.

## Database tables

- `organizations`
- `users`
- `devices`
- `device_live_snapshots` (legacy JSON snapshots)
- `device_logs` (partitioned telemetry history — voltage, current, status, fault)
