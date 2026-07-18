const usersService = require('../services/users.service');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  const users = await usersService.listUsers();
  res.json({ success: true, data: users });
});

const getOne = asyncHandler(async (req, res) => {
  const user = await usersService.getUserById(req.params.id);
  res.json({ success: true, data: user });
});

const create = asyncHandler(async (req, res) => {
  const { name, email, password, status } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ success: false, error: 'name, email, and password are required' });
  }
  const user = await usersService.createUser({ name, email, password, status }, req.user.id, req.ip);
  res.status(201).json({ success: true, data: user });
});

const update = asyncHandler(async (req, res) => {
  const user = await usersService.updateUser(req.params.id, req.body, req.user.id, req.ip);
  res.json({ success: true, data: user });
});

const remove = asyncHandler(async (req, res) => {
  await usersService.deleteUser(req.params.id, req.user.id, req.ip);
  res.json({ success: true, message: 'User deleted' });
});

module.exports = { list, getOne, create, update, remove };
