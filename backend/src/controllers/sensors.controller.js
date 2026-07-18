const sensorsService = require('../services/sensors.service');
const asyncHandler = require('../utils/asyncHandler');

const listByGateway = asyncHandler(async (req, res) => {
  const sensors = await sensorsService.listByGateway(req.params.gatewayId);
  res.json({ success: true, data: sensors });
});

const getOne = asyncHandler(async (req, res) => {
  const sensor = await sensorsService.getSensorWithPins(req.params.id);
  res.json({ success: true, data: sensor });
});

const create = asyncHandler(async (req, res) => {
  const { name, type } = req.body;
  if (!name || !type) {
    return res.status(400).json({ success: false, error: 'name and type are required' });
  }
  const sensor = await sensorsService.createSensor(req.params.gatewayId, req.body, req.user.id, req.ip);
  res.status(201).json({ success: true, data: sensor });
});

const update = asyncHandler(async (req, res) => {
  const sensor = await sensorsService.updateSensor(req.params.id, req.body, req.user.id, req.ip);
  res.json({ success: true, data: sensor });
});

const remove = asyncHandler(async (req, res) => {
  await sensorsService.deleteSensor(req.params.id, req.user.id, req.ip);
  res.json({ success: true, message: 'Sensor deleted' });
});

module.exports = { listByGateway, getOne, create, update, remove };
