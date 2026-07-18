CREATE DATABASE IF NOT EXISTS phmc CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE phmc;

CREATE TABLE IF NOT EXISTS organizations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  code VARCHAR(64) NOT NULL,
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_organizations_code (code)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  organization_id INT UNSIGNED NOT NULL,
  email VARCHAR(255) NOT NULL,
  password VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  role ENUM('admin', 'operator') NOT NULL DEFAULT 'operator',
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_users_email (email),
  KEY idx_users_organization (organization_id),
  CONSTRAINT fk_users_organization
    FOREIGN KEY (organization_id) REFERENCES organizations (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS devices (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  organization_id INT UNSIGNED NOT NULL,
  external_id VARCHAR(64) NOT NULL,
  hwid CHAR(32) NOT NULL,
  name VARCHAR(255) NOT NULL,
  area VARCHAR(255) NOT NULL DEFAULT '',
  latitude DECIMAL(10, 7) NOT NULL DEFAULT 0,
  longitude DECIMAL(10, 7) NOT NULL DEFAULT 0,
  service_expire DATE NULL,
  flow_multiplier DECIMAL(8, 2) NOT NULL DEFAULT 1.00,
  power_factor DECIMAL(4, 1) NOT NULL DEFAULT 8.5,
  params JSON NULL,
  analog_limits JSON NULL,
  schedule JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_devices_org_external (organization_id, external_id),
  UNIQUE KEY uk_devices_hwid (hwid),
  KEY idx_devices_organization (organization_id),
  CONSTRAINT fk_devices_organization
    FOREIGN KEY (organization_id) REFERENCES organizations (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS device_live_snapshots (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  device_id INT UNSIGNED NOT NULL,
  payload JSON NOT NULL,
  recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_live_snapshots_device_time (device_id, recorded_at),
  CONSTRAINT fk_live_snapshots_device
    FOREIGN KEY (device_id) REFERENCES devices (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS device_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  device_id INT UNSIGNED NOT NULL,
  voltage_r DECIMAL(10, 2) NOT NULL DEFAULT 0,
  voltage_y DECIMAL(10, 2) NOT NULL DEFAULT 0,
  voltage_b DECIMAL(10, 2) NOT NULL DEFAULT 0,
  current_r DECIMAL(10, 2) NOT NULL DEFAULT 0,
  current_y DECIMAL(10, 2) NOT NULL DEFAULT 0,
  current_b DECIMAL(10, 2) NOT NULL DEFAULT 0,
  status VARCHAR(32) NOT NULL DEFAULT 'offline',
  fault JSON NULL,
  last_updated DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id, last_updated),
  KEY idx_device_logs_device_time (device_id, last_updated)
) ENGINE=InnoDB
PARTITION BY RANGE (TO_DAYS(last_updated)) (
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
  PARTITION pmax VALUES LESS THAN MAXVALUE
);

CREATE TABLE IF NOT EXISTS daily_metrics (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  organization_id INT UNSIGNED NOT NULL,
  metric_date DATE NOT NULL,
  power_kwh DECIMAL(12, 2) NOT NULL DEFAULT 0,
  runtime_hours DECIMAL(10, 2) NOT NULL DEFAULT 0,
  start_count INT UNSIGNED NOT NULL DEFAULT 0,
  stop_count INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_daily_metrics_org_date (organization_id, metric_date),
  KEY idx_daily_metrics_org_date (organization_id, metric_date),
  CONSTRAINT fk_daily_metrics_organization
    FOREIGN KEY (organization_id) REFERENCES organizations (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS device_schedule_runtime (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slot_index TINYINT UNSIGNED NOT NULL,
  device_id INT UNSIGNED NOT NULL,
  start_time VARCHAR(5) NOT NULL,
  end_time VARCHAR(5) NOT NULL,
  started_at DATETIME NOT NULL,
  ended_at DATETIME NOT NULL,
  is_running TINYINT(1) NOT NULL DEFAULT 1,
  elapsed_time INT UNSIGNED NOT NULL DEFAULT 0,
  remaining_time INT UNSIGNED NOT NULL DEFAULT 0,
  status VARCHAR(16) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_schedule_runtime_device_slot_day (device_id, slot_index, started_at),
  KEY idx_schedule_runtime_device_open (device_id, is_running),
  KEY idx_schedule_runtime_status (status),
  CONSTRAINT fk_schedule_runtime_device
    FOREIGN KEY (device_id) REFERENCES devices (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS device_runtime_report (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  external_id VARCHAR(64) NOT NULL COMMENT 'device external_id at session time (snapshot)',
  device_id INT UNSIGNED NOT NULL COMMENT 'FK to devices.id (stable)',
  start_time DATETIME NOT NULL,
  end_time DATETIME NOT NULL,
  runtime_spent INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_runtime_report_device_start (device_id, start_time),
  KEY idx_runtime_report_external_id (external_id),
  CONSTRAINT fk_runtime_report_device
    FOREIGN KEY (device_id) REFERENCES devices (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS device_groups (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  organization_id INT UNSIGNED NOT NULL,
  name VARCHAR(255) NOT NULL,
  schedule JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_device_groups_organization (organization_id),
  CONSTRAINT fk_device_groups_organization
    FOREIGN KEY (organization_id) REFERENCES organizations (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS device_group_members (
  group_id INT UNSIGNED NOT NULL,
  device_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (group_id, device_id),
  CONSTRAINT fk_group_members_group
    FOREIGN KEY (group_id) REFERENCES device_groups (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_group_members_device
    FOREIGN KEY (device_id) REFERENCES devices (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

