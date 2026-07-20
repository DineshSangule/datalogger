const { Router } = require('express');
const dashboardController = require('../controllers/dashboard.controller');
const { authenticate } = require('../middleware/auth');

const router = Router();

router.use(authenticate);

router.get('/summary', dashboardController.getSummary);
router.get('/activity', dashboardController.getActivity);
router.get('/online-trend', dashboardController.getOnlineTrend);
router.get('/daily-reading-counts', dashboardController.getDailyReadingCounts);

module.exports = router;
