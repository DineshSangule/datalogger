const organizationsService = require('../services/organizations.service');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (_req, res) => {
  const data = await organizationsService.listOrganizations();
  res.json({ data });
});

const getById = asyncHandler(async (req, res) => {
  const data = await organizationsService.getOrganizationById(Number(req.params.id));
  res.json({ data });
});

const create = asyncHandler(async (req, res) => {
  const data = await organizationsService.createOrganization({
    name: req.body.name,
    code: req.body.code,
    status: req.body.status || 'active',
  });
  res.status(201).json({ data });
});

const update = asyncHandler(async (req, res) => {
  const data = await organizationsService.updateOrganization(Number(req.params.id), {
    name: req.body.name,
    code: req.body.code,
    status: req.body.status,
  });
  res.json({ data });
});

const remove = asyncHandler(async (req, res) => {
  await organizationsService.deleteOrganization(Number(req.params.id));
  res.status(204).send();
});

module.exports = { list, getById, create, update, remove };
