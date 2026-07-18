const telemetryService = require('../services/telemetry.service');
const sensorsService = require('../services/sensors.service');
const asyncHandler = require('../utils/asyncHandler');

/**
 * GET /api/sensors/:id/telemetry?from=&to=&limit=
 */
const getReadings = asyncHandler(async (req, res) => {
  const { from, to, limit } = req.query;
  const readings = await telemetryService.getReadings(
    req.params.id,
    from || null,
    to || null,
    limit ? Math.min(Number(limit), 2000) : 500
  );
  res.json({ success: true, data: readings });
});

/**
 * GET /api/sensors/:id/telemetry/stats?from=&to=
 */
const getStats = asyncHandler(async (req, res) => {
  const { from, to } = req.query;
  const stats = await telemetryService.getStats(req.params.id, from || null, to || null);
  res.json({ success: true, data: stats });
});

/**
 * POST /api/sensors/:id/telemetry  { value: number }
 * Push a reading manually or from an HTTP device.
 */
const pushReading = asyncHandler(async (req, res) => {
  const { value } = req.body;
  if (value === undefined || value === null) {
    return res.status(400).json({ success: false, error: 'value is required' });
  }
  // Verify sensor exists
  await sensorsService.getSensorById(req.params.id);
  await telemetryService.pushReading(req.params.id, Number(value));
  await sensorsService.updateSensorValue(req.params.id, Number(value));
  res.status(201).json({ success: true, message: 'Reading recorded' });
});

module.exports = { getReadings, getStats, pushReading };
