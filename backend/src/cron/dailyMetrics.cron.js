const cron = require('node-cron');
const env = require('../config/env');
const dailyMetricsService = require('../services/dailyMetrics.service');

let task;

function startDailyMetricsCron() {
  if (task) {
    return task;
  }

  task = cron.schedule(
    env.cronDailyMetricsRollup,
    async () => {
      try {
        const results = await dailyMetricsService.rollupTodayForAllOrganizations();
        if (results.length > 0) {
          console.log(
            `[cron] Rolled up daily_metrics for today (${results.length} organization(s))`,
          );
        }
      } catch (err) {
        console.error('[cron] Failed to roll up daily_metrics:', err.message);
      }
    },
    { scheduled: true },
  );

  console.log(`[cron] Daily metrics rollup scheduled: ${env.cronDailyMetricsRollup}`);
  return task;
}

function stopDailyMetricsCron() {
  if (task) {
    task.stop();
    task = null;
  }
}

module.exports = { startDailyMetricsCron, stopDailyMetricsCron };
