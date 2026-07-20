const gatewaysService = require('../services/gateways.service');
const sensorsService  = require('../services/sensors.service');
const liveDataService = require('../services/liveData.service');
const { isMqttConnected } = require('../services/mqtt.service');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../middleware/errorHandler');

const list = asyncHandler(async (req, res) => {
  const organizationId = req.query.organizationId
    ? Number(req.query.organizationId)
    : req.user?.organizationId;
  const data = await gatewaysService.listGateways(organizationId);
  res.json({ data });
});

const getById = asyncHandler(async (req, res) => {
  const data = await gatewaysService.getGatewayByExternalId(
    req.params.id,
    req.user?.organizationId,
  );
  res.json({ data });
});

const create = asyncHandler(async (req, res) => {
  if (req.body.hwid) {
    const existing = await gatewaysService.getGatewayByHwid(req.body.hwid);
    if (existing) {
      throw httpError(400, 'Gateway with this HWID/IMEI already exists');
    }
  }
  const data = await gatewaysService.createGateway({
    ...req.body,
    organization_id: req.user.organizationId,
  });
  res.status(201).json({ data });
});

const update = asyncHandler(async (req, res) => {
  if (req.body.hwid) {
    const existing = await gatewaysService.getGatewayByHwid(req.body.hwid);
    if (existing && existing.external_id !== req.params.id) {
      throw httpError(400, 'Gateway with this HWID/IMEI already exists');
    }
  }
  const data = await gatewaysService.updateGateway(req.params.id, req.body);
  res.json({ data });
});

const remove = asyncHandler(async (req, res) => {
  await gatewaysService.deleteGateway(req.params.id);
  res.status(204).send();
});

const getSensors = asyncHandler(async (req, res) => {
  const gateway = await gatewaysService.getGatewayByExternalId(
    req.params.id,
    req.user?.organizationId,
  );
  const data = await sensorsService.listSensors({ gatewayDbId: gateway.dbId });
  res.json({ data });
});

const getLiveData = asyncHandler(async (req, res) => {
  const gateway = await gatewaysService.getGatewayByExternalId(
    req.params.id,
    req.user?.organizationId,
  );
  const data = await liveDataService.getGatewayLiveData(gateway.hwid);
  if (!data) throw httpError(404, 'No live data cached for this gateway. Waiting for MQTT data.');
  res.json({ data });
});

const getMqttStatus = asyncHandler(async (_req, res) => {
  res.json({ connected: isMqttConnected() });
});

module.exports = { list, getById, create, update, remove, getSensors, getLiveData, getMqttStatus };
