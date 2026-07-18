-- ============================================================
--  Datalogger — Seed Data (Initial admin user + sample data)
--  Run: npm run db:seed
-- ============================================================

USE datalogger;

-- Default admin user
-- Email: admin@datalogger.local  |  Password: Admin@1234
-- Password hash generated with bcryptjs (rounds=12)
INSERT IGNORE INTO users (id, name, email, password, status) VALUES
('usr-0001-0000-0000-000000000001', 'Admin User', 'admin@datalogger.local',
 '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQyCHfCezGV/Q8gWfJGJfxoSy', 'active');

-- Sample Gateways
INSERT IGNORE INTO gateways (id, name, imei, area, lat, lng, status, wifi_strength, register_date, expiry_date) VALUES
('gw-0001-0000-0000-000000000001', 'Gateway Alpha', '351234567890001', 'Zone A - Field 1', 19.0760, 72.8777, 'online',  88, '2025-01-01', '2026-12-31'),
('gw-0002-0000-0000-000000000002', 'Gateway Beta',  '351234567890002', 'Zone B - Field 2', 19.0781, 72.8798, 'online',  74, '2025-01-01', '2026-12-31'),
('gw-0003-0000-0000-000000000003', 'Gateway Gamma', '351234567890003', 'Greenhouse',       19.0745, 72.8756, 'online',  92, '2025-02-01', '2026-12-31'),
('gw-0004-0000-0000-000000000004', 'Gateway Delta', '351234567890004', 'Storage Unit',     19.0790, 72.8812, 'offline', 15, '2025-03-01', '2026-12-31');

-- Sample Sensors for Gateway Alpha
INSERT IGNORE INTO sensors (id, gateway_id, slave_id, name, type, unit, status, current_value, min_value, max_value, wifi_strength) VALUES
('s-0001-0000-0000-000000000001', 'gw-0001-0000-0000-000000000001', 1, 'Temp Sensor 1',    'temperature', '°C',   'online', 28.4, -10, 60, 90),
('s-0002-0000-0000-000000000002', 'gw-0001-0000-0000-000000000001', 2, 'Humidity Sensor 1','humidity',    '%RH',  'online', 72.1,   0, 100, 62),
('s-0003-0000-0000-000000000003', 'gw-0001-0000-0000-000000000001', 3, 'CO2 Monitor',      'co2',         'ppm',  'online', 412.0, 300, 2000, 85),
('s-0004-0000-0000-000000000004', 'gw-0001-0000-0000-000000000001', 4, 'Light Sensor',     'light',       'lux',  'online', 3200,   0, 10000, 72),
('s-0005-0000-0000-000000000005', 'gw-0001-0000-0000-000000000001', 5, 'Pressure Sensor',  'pressure',    'hPa',  'offline',  0,  900, 1100, 25);

-- Sample Sensors for Gateway Beta
INSERT IGNORE INTO sensors (id, gateway_id, slave_id, name, type, unit, status, current_value, min_value, max_value, wifi_strength) VALUES
('s-0006-0000-0000-000000000006', 'gw-0002-0000-0000-000000000002', 1, 'Temp Sensor B1',    'temperature', '°C',   'online', 31.2, -10, 60, 91),
('s-0007-0000-0000-000000000007', 'gw-0002-0000-0000-000000000002', 2, 'Humidity Sensor B1','humidity',    '%RH',  'online', 65.8,   0, 100, 82),
('s-0008-0000-0000-000000000008', 'gw-0002-0000-0000-000000000002', 3, 'Soil Moisture',     'humidity',    '%',    'online', 43.5,   0, 100, 74);

-- Sample Sensors for Gateway Gamma
INSERT IGNORE INTO sensors (id, gateway_id, slave_id, name, type, unit, status, current_value, min_value, max_value, wifi_strength) VALUES
('s-0009-0000-0000-000000000009', 'gw-0003-0000-0000-000000000003', 1, 'Greenhouse Temp',    'temperature', '°C',   'online', 34.7, -10, 60, 89),
('s-0010-0000-0000-000000000010', 'gw-0003-0000-0000-000000000003', 2, 'Greenhouse Humidity','humidity',    '%RH',  'online', 88.2,   0, 100, 84),
('s-0011-0000-0000-000000000011', 'gw-0003-0000-0000-000000000003', 3, 'CO2 Level',          'co2',         'ppm',  'online', 680.0, 300, 2000, 78);
