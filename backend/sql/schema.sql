-- ============================================================
-- Datalogger DB Schema
-- ============================================================
CREATE DATABASE IF NOT EXISTS datalogger CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE datalogger;

DROP TABLE IF EXISTS daily_sensor_metrics;
DROP TABLE IF EXISTS sensor_readings;
DROP TABLE IF EXISTS sensors;
DROP TABLE IF EXISTS gateways;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS organizations;

-- ------------------------------------------------------------
-- organizations
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS organizations (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(255) NOT NULL,
  code        VARCHAR(64)  NOT NULL,
  status      ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_organizations_code (code)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- users
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  organization_id INT UNSIGNED NOT NULL,
  email           VARCHAR(255) NOT NULL,
  password        VARCHAR(255) NOT NULL,
  name            VARCHAR(255) NOT NULL,
  role            ENUM('admin','operator') NOT NULL DEFAULT 'operator',
  status          ENUM('active','inactive')  NOT NULL DEFAULT 'active',
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_users_email (email),
  KEY idx_users_organization (organization_id),
  CONSTRAINT fk_users_organization
    FOREIGN KEY (organization_id) REFERENCES organizations (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- gateways
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS gateways (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  organization_id  INT UNSIGNED NOT NULL,
  external_id      VARCHAR(64)  NOT NULL,
  hwid             CHAR(32)     NOT NULL,
  name             VARCHAR(255) NOT NULL,
  area             VARCHAR(255) NOT NULL DEFAULT '',
  location         VARCHAR(255) NOT NULL DEFAULT '',
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_gateways_org_ext (organization_id, external_id),
  UNIQUE KEY uk_gateways_hwid (hwid),
  KEY idx_gateways_organization (organization_id),
  CONSTRAINT fk_gateways_organization
    FOREIGN KEY (organization_id) REFERENCES organizations (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- sensors
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sensors (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  gateway_id    INT UNSIGNED NOT NULL,
  slave_id      TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `key`         VARCHAR(64) NOT NULL,
  name          VARCHAR(255) NOT NULL,
  type          ENUM(
                  'temperature','humidity','ultrasonic','pressure',
                  'co2','light','energy','switch','card',
                  'flow','pm2','pm2_5','tds'
                ) NOT NULL DEFAULT 'temperature',
  unit          VARCHAR(32)  NOT NULL DEFAULT '',
  status        ENUM('online','offline','warning') NOT NULL DEFAULT 'offline',
  current_value DECIMAL(14,4) NOT NULL DEFAULT 0,
  min_value     DECIMAL(14,4) NOT NULL DEFAULT 0,
  max_value     DECIMAL(14,4) NOT NULL DEFAULT 100,
  wifi_strength TINYINT UNSIGNED NOT NULL DEFAULT 0,
  tank_height   DECIMAL(10,2) NULL,
  tank_area     DECIMAL(14,2) NULL,
  sensor_offset DECIMAL(10,2) NULL,
  pins          JSON NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_sensors_gateway (gateway_id),
  CONSTRAINT fk_sensors_gateway
    FOREIGN KEY (gateway_id) REFERENCES gateways (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- sensor_readings
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sensor_readings (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  sensor_id   INT UNSIGNED NOT NULL,
  value       DECIMAL(14,4) NOT NULL DEFAULT 0,
  unit        VARCHAR(32)   NOT NULL DEFAULT '',
  raw_payload JSON NULL,
  status      VARCHAR(32)   NOT NULL DEFAULT 'online',
  recorded_at DATETIME      NOT NULL,
  PRIMARY KEY (id, recorded_at),
  KEY idx_readings_sensor_time (sensor_id, recorded_at)
) ENGINE=InnoDB
PARTITION BY RANGE (TO_DAYS(recorded_at)) (
  PARTITION p202601 VALUES LESS THAN (TO_DAYS('2026-02-01')),
  PARTITION p202602 VALUES LESS THAN (TO_DAYS('2026-03-01')),
  PARTITION p202603 VALUES LESS THAN (TO_DAYS('2026-04-01')),
  PARTITION p202604 VALUES LESS THAN (TO_DAYS('2026-05-01')),
  PARTITION p202605 VALUES LESS THAN (TO_DAYS('2026-06-01')),
  PARTITION p202606 VALUES LESS THAN (TO_DAYS('2026-07-01')),
  PARTITION p202607 VALUES LESS THAN (TO_DAYS('2026-08-01')),
  PARTITION p202608 VALUES LESS THAN (TO_DAYS('2026-09-01')),
  PARTITION p202609 VALUES LESS THAN (TO_DAYS('2026-10-01')),
  PARTITION p202610 VALUES LESS THAN (TO_DAYS('2026-11-01')),
  PARTITION p202611 VALUES LESS THAN (TO_DAYS('2026-12-01')),
  PARTITION p202612 VALUES LESS THAN (TO_DAYS('2027-01-01')),
  PARTITION pmax    VALUES LESS THAN MAXVALUE
);

-- ------------------------------------------------------------
-- daily_sensor_metrics
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS daily_sensor_metrics (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  sensor_id     INT UNSIGNED NOT NULL,
  metric_date   DATE NOT NULL,
  min_value     DECIMAL(14,4) NOT NULL DEFAULT 0,
  max_value     DECIMAL(14,4) NOT NULL DEFAULT 0,
  avg_value     DECIMAL(14,4) NOT NULL DEFAULT 0,
  reading_count INT UNSIGNED  NOT NULL DEFAULT 0,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_dsm_sensor_date (sensor_id, metric_date),
  KEY idx_dsm_sensor_date (sensor_id, metric_date),
  CONSTRAINT fk_dsm_sensor
    FOREIGN KEY (sensor_id) REFERENCES sensors (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;
