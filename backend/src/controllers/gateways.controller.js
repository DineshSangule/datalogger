const gatewaysService = require('../services/gateways.service');
const asyncHandler = require('../utils/asyncHandler');

/**
 * @swagger
 * /api/gateways:
 *   get:
 *     summary: List all gateways with sensor counts
 *     tags: [Gateways]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of gateways
 */
const list = asyncHandler(async (req, res) => {
  const gateways = await gatewaysService.listGateways();
  res.json({ success: true, data: gateways });
});

const getOne = asyncHandler(async (req, res) => {
  const gateway = await gatewaysService.getGatewayById(req.params.id);
  res.json({ success: true, data: gateway });
});

const create = asyncHandler(async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ success: false, error: 'Gateway name is required' });
  const gateway = await gatewaysService.createGateway(req.body, req.user.id, req.ip);
  res.status(201).json({ success: true, data: gateway });
});

const update = asyncHandler(async (req, res) => {
  const gateway = await gatewaysService.updateGateway(req.params.id, req.body, req.user.id, req.ip);
  res.json({ success: true, data: gateway });
});

const remove = asyncHandler(async (req, res) => {
  await gatewaysService.deleteGateway(req.params.id, req.user.id, req.ip);
  res.json({ success: true, message: 'Gateway deleted' });
});

module.exports = { list, getOne, create, update, remove };
