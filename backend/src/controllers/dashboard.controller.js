const dashboardService = require('../services/dashboard.service');
const asyncHandler = require('../utils/asyncHandler');

const getSummary = asyncHandler(async (req, res) => {
  const data = await dashboardService.getSummary(req.user?.organizationId);
  res.json({ data });
});

const getActivity = asyncHandler(async (req, res) => {
  const limit = req.query.limit ? Number(req.query.limit) : 20;
  const data  = await dashboardService.getActivity(limit);
  res.json({ data });
});

const getOnlineTrend = asyncHandler(async (req, res) => {
  const data = await dashboardService.getOnlineTrend(req.user?.organizationId);
  res.json({ data });
});

const getDailyReadingCounts = asyncHandler(async (req, res) => {
  const days = req.query.days ? Number(req.query.days) : 7;
  const data = await dashboardService.getDailyReadingCounts(req.user?.organizationId, days);
  res.json({ data });
});

module.exports = { getSummary, getActivity, getOnlineTrend, getDailyReadingCounts };
