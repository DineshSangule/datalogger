USE datalogger;

-- Organization
INSERT INTO organizations (name, code, status) VALUES
  ('Agromation India', 'agromation', 'active')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Admin user (password: admin123)
INSERT INTO users (organization_id, email, password, name, role, status) VALUES
  (1, 'admin@agromation.in', 'admin123', 'Admin User', 'admin', 'active'),
  (1, 'operator@agromation.in', 'op1234', 'Field Operator', 'operator', 'active')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Gateways
INSERT INTO gateways
  (organization_id, external_id, hwid, name, area, location, ip_address, firmware_version, status)
VALUES
  (1, 'gw-001', '00000000000000000000000000000001', 'Gateway Alpha', 'Field A - North',
   'Plot 12, Block A', '192.168.1.101', 'v2.4.1', 'online'),
  (1, 'gw-002', '00000000000000000000000000000002', 'Gateway Beta',  'Field B - South',
   'Plot 7, Block B',  '192.168.1.102', 'v2.4.1', 'online'),
  (1, 'gw-003', '00000000000000000000000000000003', 'Gateway Gamma', 'Greenhouse 1',
   'Greenhouse Complex','192.168.1.103', 'v2.3.8', 'online'),
  (1, 'gw-004', '00000000000000000000000000000004', 'Gateway Delta', 'Storage Unit',
   'Warehouse Block C', '192.168.1.104', 'v2.3.5', 'offline')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Sensors for Gateway Alpha (id=1)
INSERT INTO sensors (gateway_id, slave_id, `key`, name, type, unit, min_value, max_value, status) VALUES
  (1, 1, 'temp',     'Temp Sensor 1',      'temperature', '°C',    -10,  60,    'online'),
  (1, 2, 'humidity', 'Humidity Sensor 1',  'humidity',    '%RH',   0,    100,   'online'),
  (1, 3, 'level',    'Ultrasonic Level',   'ultrasonic',  'cm',    0,    400,   'online'),
  (1, 4, 'co2',      'CO2 Monitor',        'co2',         'ppm',   300,  2000,  'online'),
  (1, 5, 'energy',   'Energy Meter 1',     'energy',      'kWh',   0,    99999, 'online'),
  (1, 6, 'flow',     'Main Flow Meter',    'flow',        'L/min', 0,    100,   'online'),
  (1, 7, 'tds',      'Water TDS Analyzer', 'tds',         'ppm',   0,    1000,  'online')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Sensors for Gateway Beta (id=2)
INSERT INTO sensors (gateway_id, slave_id, `key`, name, type, unit, min_value, max_value, status) VALUES
  (2, 1, 'temp',     'Temp Sensor B1',    'temperature', '°C',  -10, 60,    'online'),
  (2, 2, 'humidity', 'Humidity Sensor B1','humidity',    '%RH', 0,   100,   'online'),
  (2, 3, 'soil',     'Soil Moisture',     'humidity',    '%',   0,   100,   'online'),
  (2, 4, 'energy',   'Main Power Meter',  'energy',      'kWh', 0,   99999, 'online'),
  (2, 5, 'pm2_5',    'Dust PM2.5',        'pm2_5',       'µg/m³',0, 500,   'online')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Sensors for Gateway Gamma (id=3)
INSERT INTO sensors (gateway_id, slave_id, `key`, name, type, unit, min_value, max_value, status) VALUES
  (3, 1, 'temp',     'Greenhouse Temp',     'temperature', '°C',    -10, 60,   'online'),
  (3, 2, 'humidity', 'Greenhouse Humidity', 'humidity',    '%RH',   0,   100,  'online'),
  (3, 3, 'co2',      'CO2 Level',           'co2',         'ppm',   300, 2000, 'online'),
  (3, 4, 'level',    'Water Level',         'ultrasonic',  'cm',    0,   400,  'online'),
  (3, 5, 'light',    'Light Control',       'light',       'lux',   0,   10000,'offline')
ON DUPLICATE KEY UPDATE name = VALUES(name);
