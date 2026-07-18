const authService = require('../services/auth.service');
const asyncHandler = require('../utils/asyncHandler');

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const result = await authService.login(email, password);
  res.json({
    token: result.token,
    expiresIn: result.expiresIn,
    user: {
      id: result.user.id,
      email: result.user.email,
      name: result.user.name,
      role: result.user.role,
      organizationId: result.user.organizationId,
    },
  });
});

const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.tokenJti);
  res.json({ message: 'Logged out' });
});

const me = asyncHandler(async (req, res) => {
  res.json({ user: req.user });
});

const verifyPassword = asyncHandler(async (req, res) => {
  const { password } = req.body;
  await authService.verifyPassword(req.user.id, password);
  res.json({ success: true, message: 'Password verified' });
});

module.exports = { login, logout, me, verifyPassword };
