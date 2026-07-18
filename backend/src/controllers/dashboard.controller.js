const dailyMetricsService = require('../services/dailyMetrics.service');
const asyncHandler = require('../utils/asyncHandler');

const getDailyMetrics = asyncHandler(async (req, res) => {
  const days = req.query.days ? Number(req.query.days) : 7;
  const data = await dailyMetricsService.listDailyMetrics(req.user.organizationId, days);
  res.json({ data });
});

module.exports = {
  getDailyMetrics,
};
