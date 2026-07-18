USE phmc;

INSERT INTO organizations (name, code, status)
VALUES ('PHMC Demo', 'phmc-demo', 'active')
ON DUPLICATE KEY UPDATE name = VALUES(name);

SET @org_id = (SELECT id FROM organizations WHERE code = 'phmc-demo' LIMIT 1);

INSERT INTO users (organization_id, email, password, name, role, status)
VALUES (
  @org_id,
  'admin@phmc.io',
  'admin123',
  'Admin',
  'admin',
  'active'
)
ON DUPLICATE KEY UPDATE
  password = VALUES(password),
  name = VALUES(name),
  status = VALUES(status);

INSERT INTO devices (
  organization_id,
  external_id,
  hwid,
  name,
  area,
  latitude,
  longitude,
  service_expire,
  flow_multiplier,
  params,
  analog_limits
)
SELECT
  @org_id,
  'd1',
  'a1b2c3d4e5f6789012345678abcdef01',
  'Pump Alpha-01',
  'North Field',
  30.9010,
  75.8570,
  '2027-02-05',
  1.00,
  JSON_OBJECT(
    'protection', 'On',
    'loopingTime', 40,
    'autoMode', 'Off',
    'timerStatus', 'Off',
    'deviceTime', DATE_FORMAT(NOW(), '%Y-%m-%d %H:%i:%s')
  ),
  JSON_ARRAY()
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM devices WHERE organization_id = @org_id AND external_id = 'd1'
);

INSERT INTO devices (
  organization_id,
  external_id,
  hwid,
  name,
  area,
  latitude,
  longitude,
  service_expire,
  flow_multiplier,
  params,
  analog_limits
)
SELECT
  @org_id,
  'd4',
  'b2c3d4e5f6789012345678abcdef123',
  'PUMP-4',
  'Pimpri',
  18.6298,
  73.7997,
  '2027-02-05',
  1.00,
  JSON_OBJECT(
    'protection', 'On',
    'loopingTime', 40,
    'autoMode', 'Off',
    'timerStatus', 'Off',
    'deviceTime', DATE_FORMAT(NOW(), '%Y-%m-%d %H:%i:%s')
  ),
  JSON_ARRAY()
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM devices WHERE organization_id = @org_id AND external_id = 'd4'
);
