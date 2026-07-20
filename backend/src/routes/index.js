const { Router } = require('express');
const authRoutes = require('./auth.routes');
const organizationsRoutes = require('./organizations.routes');
const usersRoutes = require('./users.routes');
const gatewaysRoutes = require('./gateways.routes');
const sensorsRoutes = require('./sensors.routes');
const dashboardRoutes = require('./dashboard.routes');
const { createRateLimiter } = require('../middleware/rateLimit');

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'datalogger-api' });
});

router.use(createRateLimiter('api-global'));
router.use('/auth', authRoutes);
router.use('/organizations', organizationsRoutes);
router.use('/users', usersRoutes);
router.use('/gateways', gatewaysRoutes);
router.use('/sensors', sensorsRoutes);
router.use('/dashboard', dashboardRoutes);

module.exports = router;
