const cron = require('node-cron');
const env = require('../config/env');
const dailyMetricsService = require('../services/dailyMetrics.service');

let task;

function startDailyMetricsCron() {
  if (task) {
    return task;
  }

  task = cron.schedule(
    env.cronDailyMetrics,
    async () => {
      try {
        const result = await dailyMetricsService.rollupAllSensors();
        if (result.rolled > 0) {
          console.log(
            `[cron] Rolled up daily metrics for ${result.rolled} sensor(s) on ${result.date}`,
          );
        }
      } catch (err) {
        console.error('[cron] Failed to roll up daily metrics:', err.message);
      }
    },
    { scheduled: true },
  );

  console.log(`[cron] Daily metrics rollup scheduled: ${env.cronDailyMetrics}`);
  return task;
}

function stopDailyMetricsCron() {
  if (task) {
    task.stop();
    task = null;
  }
}

module.exports = { startDailyMetricsCron, stopDailyMetricsCron };
