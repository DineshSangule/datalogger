const sensorsService     = require('../services/sensors.service');
const gatewaysService    = require('../services/gateways.service');
const readingsService    = require('../services/readings.service');
const liveDataService    = require('../services/liveData.service');
const dailyMetricsService= require('../services/dailyMetrics.service');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../middleware/errorHandler');

const list = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.gatewayId) filter.gatewayExternalId = req.query.gatewayId;
  if (req.user?.organizationId) filter.organizationId = req.user.organizationId;
  const data = await sensorsService.listSensors(filter);
  res.json({ data });
});

const getById = asyncHandler(async (req, res) => {
  const data = await sensorsService.getSensorById(Number(req.params.id));
  res.json({ data });
});

const create = asyncHandler(async (req, res) => {
  const gateway = await gatewaysService.getGatewayByExternalId(
    req.body.gatewayId,
    req.user?.organizationId,
  );
  const data = await sensorsService.createSensor(gateway.dbId, req.body);
  res.status(201).json({ data });
});

const update = asyncHandler(async (req, res) => {
  const data = await sensorsService.updateSensor(Number(req.params.id), req.body);
  res.json({ data });
});

const remove = asyncHandler(async (req, res) => {
  await sensorsService.deleteSensor(Number(req.params.id));
  res.status(204).send();
});

const getReadings = asyncHandler(async (req, res) => {
  const data = await readingsService.listReadings(Number(req.params.id), {
    startDate: req.query.startDate,
    endDate:   req.query.endDate,
    frequency: req.query.frequency ?? '15min',
  });
  res.json({ data });
});

const getLiveData = asyncHandler(async (req, res) => {
  const sensor = await sensorsService.getSensorById(Number(req.params.id));
  const cached = await liveDataService.getSensorLiveData(sensor.id);
  if (!cached) throw httpError(404, 'No live data cached for this sensor');
  res.json({ data: { ...sensor, live: cached } });
});

const getDailyMetrics = asyncHandler(async (req, res) => {
  const days = req.query.days ? Number(req.query.days) : 30;
  const data = await dailyMetricsService.getSensorDailyMetrics(Number(req.params.id), days);
  res.json({ data });
});

module.exports = { list, getById, create, update, remove, getReadings, getLiveData, getDailyMetrics };
