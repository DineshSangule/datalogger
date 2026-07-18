const cron = require('node-cron');
const env = require('../config/env');
const liveDataService = require('../services/liveData.service');

let task;

function startLiveDataCron() {
  if (task) {
    return task;
  }

  task = cron.schedule(
    env.cronLiveDataSave,
    async () => {
      try {
        const result = await liveDataService.scanAndPersistAllLiveKeys();
        if (result.saved > 0) {
          console.log(`[cron] Saved ${result.saved} device log row(s) to MySQL`);
        }
      } catch (err) {
        console.error('[cron] Failed to persist live data:', err.message);
      }
    },
    { scheduled: true },
  );

  console.log(`[cron] Live data persistence scheduled: ${env.cronLiveDataSave}`);
  return task;
}

function stopLiveDataCron() {
  if (task) {
    task.stop();
    task = null;
  }
}

module.exports = { startLiveDataCron, stopLiveDataCron };
