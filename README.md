# Datalogger Multi-Tenant Gateway & Modbus Telemetry System

A comprehensive multi-tenant industrial IoT monitoring application. It handles Modbus sensor telemetry from remote hardware gateways, caches the real-time streams in Redis, and persists aggregated time-series readings to monthly-partitioned MySQL tables.

---

## 🚀 Project Overview

The project consists of two main parts:
1. **Frontend (Angular)**: A responsive, premium dashboard visualization UI.
2. **Backend (Node.js & Express)**: A multi-tenant REST API with integrated Redis caching, JWT session management, background cron rollups, and an MQTT telemetry subscription client.

---

## 🛠️ Tech Stack

### Frontend
- **Angular 18+** with standalone components, Signals, and reactive routing
- **Apache ECharts** for real-time historical graphs and sensor level indicators
- **Tailwind CSS** or premium Vanilla CSS styling layouts

### Backend
- **Express** REST routing server
- **MySQL** connection pool (plain queries with named placeholders)
- **Redis** for session tokens, telemetry caches, and route rate-limiting
- **MQTT (MQTT.js)** client subscribing to remote telemetry streams
- **Node-Cron** background tasks for telemetry database flushes, midnight metrics rollups, and monthly time-series table partitioning

---

## ⚙️ Quick Start

### 1. Database Setup (MySQL)
Create the database and ingest mock seeding data:
```bash
cd backend
npm run db:schema
npm run db:seed
```
This sets up the tables (`organizations`, `users`, `gateways`, `sensors`, `sensor_readings`, `daily_sensor_metrics`) and seeds a default organization (Agromation) and default test user credentials:
- **Email**: `admin@agromation.in`
- **Password**: `admin123`

### 2. Backend API Setup
1. Copy environmental example:
   ```bash
   cp .env.example .env
   ```
2. Adjust environment configs in `.env` if necessary.
3. Start the API server in development mode:
   ```bash
   npm run dev
   ```
The backend API listens on `http://localhost:3001`.

### 3. Frontend UI Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the Angular dev server:
   ```bash
   npm start
   ```
The UI loads in your browser at `http://localhost:4200/`. Log in with the seeded admin credentials.

---

## 📡 Live Telemetry Ingestion Pipeline
- Gateways publish JSON sensor readouts to topic `datalogger/<hwid>/data`.
- The MQTT client in the backend parses the telemetry payload, updates the gateway state to `online`, caches the sensors' current values in Redis (`dl:sensor:<id>:last` with a 15-minute TTL), and logs a system activity event.
- Every 15 minutes, `saveLiveData.cron.js` scans the active Redis cache snapshots, normalizes the data, and bulk-inserts them into the monthly-partitioned `sensor_readings` table.

---

## 🔌 API Endpoints Documentation

All requests (except authentication routes) require a JWT bearer token injected in the headers: `Authorization: Bearer <token>`.

### 1. Authentication
* **`POST /api/auth/login`**: Authenticates a user.
  - **Body**: `{ "email": "admin@agromation.in", "password": "admin123" }`
  - **Returns**: `{ "token": "JWT_TOKEN", "user": { "id", "name", "email", "role" } }`
* **`POST /api/auth/logout`**: Terminate session and invalidate session token key inside Redis.

### 2. Gateways
* **`GET /api/gateways`**: Fetch list of gateways.
* **`GET /api/gateways/:id`**: Get details of a single gateway.
* **`POST /api/gateways`**: Create a new gateway record.
  - **Body**: `{ "external_id": "gw-001", "name": "Alpha", "ip_address": "192.168.1.101" }`
* **`PUT /api/gateways/:id`**: Update gateway profile.
* **`DELETE /api/gateways/:id`**: Delete gateway record.
* **`GET /api/gateways/:id/sensors`**: Fetch sensors linked to the gateway.
* **`GET /api/gateways/:id/live`**: Fetch latest live cached JSON telemetry from Redis.
* **`GET /api/gateways/mqtt/status`**: Check MQTT broker connection status.

### 3. Sensors
* **`GET /api/sensors`**: Fetch list of sensors (optional query filter: `?gatewayId=<id>`).
* **`GET /api/sensors/:id`**: Get details of a single sensor.
* **`POST /api/sensors`**: Add a sensor to a gateway.
  - **Body**: `{ "gatewayId": "gw-001", "slaveId": 1, "name": "Temp 1", "type": "temperature", "unit": "°C", "minValue": 0, "maxValue": 100 }`
* **`PUT /api/sensors/:id`**: Update sensor parameters.
* **`DELETE /api/sensors/:id`**: Remove a sensor.
* **`GET /api/sensors/:id/live`**: Get live cached value from Redis.
* **`GET /api/sensors/:id/daily-metrics`**: Get min/max/average historical metrics (default last 30 days).
* **`GET /api/sensors/:id/readings`**: Fetch aggregated time-series logs.
  - **Query Params**: `?startDate=2026-07-01&endDate=2026-07-18&frequency=15min` (frequencies: `1min`, `5min`, `15min`, `1h`, `raw`).

### 4. Dashboard Analytics
* **`GET /api/dashboard/summary`**: Count active gateways, active sensors, and online status.
* **`GET /api/dashboard/activity`**: Retrieve recent telemetry log activities feed from Redis.
* **`GET /api/dashboard/online-trend`**: Hourly count of online gateways over the last 24 hours.
* **`GET /api/dashboard/daily-reading-counts`**: Number of logs processed per day.
