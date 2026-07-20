const cron = require('node-cron');
const env = require('../config/env');
const liveDataService = require('../services/liveData.service');
const readingsService = require('../services/readings.service');

let task;

function startLiveDataCron() {
  if (task) {
    return task;
  }

  task = cron.schedule(
    env.cronLiveDataSave,
    async () => {
      try {
        const records = await liveDataService.collectLiveReadingsForPersist();
        if (records.length > 0) {
          await readingsService.bulkInsert(records);
          console.log(`[cron] Saved ${records.length} sensor reading(s) to MySQL`);
        }
      } catch (err) {
        console.error('[cron] Failed to persist live readings:', err.message);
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
