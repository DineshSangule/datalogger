const { Router } = require('express');
const authRoutes = require('./auth.routes');
const organizationsRoutes = require('./organizations.routes');
const usersRoutes = require('./users.routes');
const devicesRoutes = require('./devices.routes');
const dashboardRoutes = require('./dashboard.routes');
const runtimeReportsRoutes = require('./runtimeReports.routes');
const deviceGroupsRoutes = require('./deviceGroups.routes');
const { createRateLimiter } = require('../middleware/rateLimit');

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'phmc-api' });
});

router.use(createRateLimiter('api-global'));
router.use('/auth', authRoutes);
router.use('/organizations', organizationsRoutes);
router.use('/users', usersRoutes);
router.use('/devices', devicesRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/runtime-reports', runtimeReportsRoutes);
router.use('/device-groups', deviceGroupsRoutes);

module.exports = router;
