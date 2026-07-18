const usersService = require('../services/users.service');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  const organizationId = req.query.organizationId
    ? Number(req.query.organizationId)
    : undefined;
  const data = await usersService.listUsers(organizationId);
  res.json({ data });
});

const getById = asyncHandler(async (req, res) => {
  const data = await usersService.getUserById(Number(req.params.id));
  res.json({ data });
});

const create = asyncHandler(async (req, res) => {
  const data = await usersService.createUser(req.body);
  res.status(201).json({ data });
});

const update = asyncHandler(async (req, res) => {
  const data = await usersService.updateUser(Number(req.params.id), req.body);
  res.json({ data });
});

const remove = asyncHandler(async (req, res) => {
  await usersService.deleteUser(Number(req.params.id));
  res.status(204).send();
});

module.exports = { list, getById, create, update, remove };
