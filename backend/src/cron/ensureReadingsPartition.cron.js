const cron = require('node-cron');
const env = require('../config/env');
const { ensureNextMonthPartition } = require('../services/sensorReadingsPartition.service');

let task;

function startReadingsPartitionCron() {
  if (task) {
    return task;
  }

  task = cron.schedule(
    env.cronReadingsPartition,
    async () => {
      try {
        const result = await ensureNextMonthPartition();
        if (result.skipped) {
          console.warn(`[cron] sensor_readings partition check skipped: ${result.skipped}`);
          return;
        }
        if (result.created) {
          console.log(
            `[cron] Created sensor_readings partition ${result.partitionName} for ${result.targetMonth}`,
          );
        }
      } catch (err) {
        console.error('[cron] Failed to ensure sensor_readings partition:', err.message);
      }
    },
    { scheduled: true },
  );

  console.log(`[cron] sensor_readings partition check scheduled: ${env.cronReadingsPartition}`);
  return task;
}

function stopReadingsPartitionCron() {
  if (task) {
    task.stop();
    task = null;
  }
}

module.exports = { startReadingsPartitionCron, stopReadingsPartitionCron };
