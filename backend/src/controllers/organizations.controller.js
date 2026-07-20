const organizationsService = require('../services/organizations.service');
const asyncHandler = require('../utils/asyncHandler');

const list    = asyncHandler(async (_req, res) => {
  res.json({ data: await organizationsService.listOrganizations() });
});
const getById = asyncHandler(async (req, res) => {
  res.json({ data: await organizationsService.getOrganizationById(Number(req.params.id)) });
});
const create  = asyncHandler(async (req, res) => {
  const data = await organizationsService.createOrganization(req.body);
  res.status(201).json({ data });
});
const update  = asyncHandler(async (req, res) => {
  res.json({ data: await organizationsService.updateOrganization(Number(req.params.id), req.body) });
});
const remove  = asyncHandler(async (req, res) => {
  await organizationsService.deleteOrganization(Number(req.params.id));
  res.status(204).send();
});

module.exports = { list, getById, create, update, remove };
