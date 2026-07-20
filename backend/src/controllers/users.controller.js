const usersService = require('../services/users.service');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  const orgId = req.query.organizationId ? Number(req.query.organizationId) : req.user?.organizationId;
  res.json({ data: await usersService.listUsers(orgId) });
});
const getById = asyncHandler(async (req, res) => {
  res.json({ data: await usersService.getUserById(Number(req.params.id)) });
});
const create = asyncHandler(async (req, res) => {
  const data = await usersService.createUser({
    ...req.body,
    organization_id: req.body.organization_id ?? req.user.organizationId,
  });
  res.status(201).json({ data });
});
const update = asyncHandler(async (req, res) => {
  res.json({ data: await usersService.updateUser(Number(req.params.id), req.body) });
});
const remove = asyncHandler(async (req, res) => {
  await usersService.deleteUser(Number(req.params.id));
  res.status(204).send();
});

module.exports = { list, getById, create, update, remove };
