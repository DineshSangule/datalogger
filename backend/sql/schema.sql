-- ============================================================
--  Datalogger IoT Backend — MySQL Schema
--  Run: npm run db:setup
--  Compatible with phpMyAdmin / MySQL 8.0+
-- ============================================================

CREATE DATABASE IF NOT EXISTS datalogger CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE datalogger;

-- ── Users ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id          VARCHAR(36)   NOT NULL DEFAULT (UUID()),
  name        VARCHAR(120)  NOT NULL,
  email       VARCHAR(200)  NOT NULL UNIQUE,
  password    VARCHAR(255)  NOT NULL COMMENT 'bcrypt hashed',
  status      ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── Gateways ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS gateways (
  id              VARCHAR(36)   NOT NULL DEFAULT (UUID()),
  name            VARCHAR(120)  NOT NULL,
  imei            VARCHAR(50)   NULL,
  area            VARCHAR(120)  NULL,
  lat             DECIMAL(10,7) NULL COMMENT 'GPS Latitude',
  lng             DECIMAL(10,7) NULL COMMENT 'GPS Longitude',
  status          ENUM('online','offline') NOT NULL DEFAULT 'offline',
  wifi_strength   TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '0-100 percent',
  register_date   DATE          NULL,
  expiry_date     DATE          NULL,
  created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── Sensors ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sensors (
  id              VARCHAR(36)   NOT NULL DEFAULT (UUID()),
  gateway_id      VARCHAR(36)   NOT NULL,
  slave_id        TINYINT UNSIGNED NOT NULL DEFAULT 1,
  name            VARCHAR(120)  NOT NULL,
  type            VARCHAR(30)   NOT NULL COMMENT 'temperature,humidity,co2,pressure,etc.',
  unit            VARCHAR(20)   NULL,
  status          ENUM('online','offline','warning') NOT NULL DEFAULT 'offline',
  current_value   DOUBLE        NULL DEFAULT 0,
  min_value       DOUBLE        NOT NULL DEFAULT 0,
  max_value       DOUBLE        NOT NULL DEFAULT 100,
  wifi_strength   TINYINT UNSIGNED NOT NULL DEFAULT 0,
  tank_height     DOUBLE        NULL COMMENT 'cm — for ultrasonic sensors',
  tank_area       DOUBLE        NULL COMMENT 'cm² — for ultrasonic sensors',
  sensor_offset   DOUBLE        NULL COMMENT 'cm — for ultrasonic sensors',
  last_updated    DATETIME      NULL,
  created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_gateway_id (gateway_id),
  CONSTRAINT fk_sensor_gateway FOREIGN KEY (gateway_id) REFERENCES gateways (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── Telemetry (Time-series sensor readings) ───────────────
CREATE TABLE IF NOT EXISTS telemetry (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  sensor_id   VARCHAR(36)     NOT NULL,
  value       DOUBLE          NOT NULL,
  recorded_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_sensor_recorded (sensor_id, recorded_at),
  CONSTRAINT fk_telemetry_sensor FOREIGN KEY (sensor_id) REFERENCES sensors (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── Audit Logs (all important user actions) ───────────────
CREATE TABLE IF NOT EXISTS audit_logs (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     VARCHAR(36)     NULL,
  action      VARCHAR(80)     NOT NULL COMMENT 'e.g. GATEWAY_CREATED, USER_LOGIN',
  resource    VARCHAR(50)     NULL COMMENT 'gateways, sensors, users',
  resource_id VARCHAR(36)     NULL,
  ip          VARCHAR(45)     NULL,
  details     JSON            NULL,
  created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_audit_action (action),
  KEY idx_audit_user (user_id),
  KEY idx_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── Sensor Pin Configs (for IO card types) ────────────────
CREATE TABLE IF NOT EXISTS sensor_pins (
  id          INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  sensor_id   VARCHAR(36)     NOT NULL,
  pin         VARCHAR(20)     NOT NULL,
  name        VARCHAR(80)     NOT NULL,
  value       TINYINT         NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_pin_sensor (sensor_id),
  CONSTRAINT fk_pin_sensor FOREIGN KEY (sensor_id) REFERENCES sensors (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
