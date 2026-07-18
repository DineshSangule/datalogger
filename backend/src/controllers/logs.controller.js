const { listAuditLogs } = require('../services/auditLog.service');
const { query } = require('../db/pool');
const asyncHandler = require('../utils/asyncHandler');

/**
 * GET /api/logs/audit?action=&userId=&limit=&offset=
 */
const getAuditLogs = asyncHandler(async (req, res) => {
  const { action, userId, limit, offset } = req.query;
  const logs = await listAuditLogs({
    action: action || null,
    userId: userId || null,
    limit: limit ? Math.min(Number(limit), 500) : 100,
    offset: offset ? Number(offset) : 0,
  });
  res.json({ success: true, data: logs });
});

/**
 * GET /api/logs/system - reads today's error log file lines
 */
const getSystemLogs = asyncHandler(async (req, res) => {
  const fs = require('fs');
  const path = require('path');
  const today = new Date().toISOString().split('T')[0];
  const logFile = path.join(__dirname, '..', '..', 'logs', `error-${today}.log`);

  if (!fs.existsSync(logFile)) {
    return res.json({ success: true, data: [] });
  }

  const content = fs.readFileSync(logFile, 'utf8');
  const lines = content.trim().split('\n').filter(Boolean).slice(-200); // last 200 lines
  res.json({ success: true, data: lines });
});

/**
 * GET /api/dashboard - summary stats
 */
const getDashboard = asyncHandler(async (req, res) => {
  const [gwStats] = await query(`
    SELECT
      COUNT(*) AS total_gateways,
      SUM(CASE WHEN status='online' THEN 1 ELSE 0 END) AS online_gateways,
      SUM(CASE WHEN status='offline' THEN 1 ELSE 0 END) AS offline_gateways
    FROM gateways
  `);

  const [sensorStats] = await query(`
    SELECT
      COUNT(*) AS total_sensors,
      SUM(CASE WHEN status='online' THEN 1 ELSE 0 END) AS online_sensors,
      SUM(CASE WHEN status='offline' THEN 1 ELSE 0 END) AS offline_sensors,
      SUM(CASE WHEN status='warning' THEN 1 ELSE 0 END) AS warning_sensors
    FROM sensors
  `);

  res.json({
    success: true,
    data: {
      gateways: gwStats,
      sensors: sensorStats,
    },
  });
});

module.exports = { getAuditLogs, getSystemLogs, getDashboard };
