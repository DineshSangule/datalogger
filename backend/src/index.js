const createApp = require('./app');
const env = require('./config/env');
const { pool } = require('./db/pool');
const { getRedis, closeRedis } = require('./redis/client');
const { startLiveDataCron, stopLiveDataCron } = require('./cron/saveLiveData.cron');
const {
  startDailyMetricsCron,
  stopDailyMetricsCron,
} = require('./cron/dailyMetrics.cron');
const {
  startDeviceLogsPartitionCron,
  stopDeviceLogsPartitionCron,
} = require('./cron/ensureDeviceLogsPartition.cron');
const { startMqttService, stopMqttService } = require('./services/mqtt.service');
const { ensureNextMonthPartition } = require('./services/deviceLogsPartition.service');
const {
  startScheduleRuntimeCron,
  stopScheduleRuntimeCron,
} = require('./cron/scheduleRuntime.cron');
const {
  startDeviceStatusCron,
  stopDeviceStatusCron,
} = require('./cron/deviceStatus.cron');
const {
  startScheduleMidnightAbortCron,
  stopScheduleMidnightAbortCron,
} = require('./cron/scheduleRuntimeMidnight.cron');
const { runScheduleRuntimeCheck } = require('./services/scheduleRuntime.service');

async function start() {
  await pool.query('SELECT 1');
  await getRedis();

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`PHMC API listening on http://localhost:${env.port}`);
  });

  startMqttService();
  startLiveDataCron();
  startDailyMetricsCron();
  startDeviceLogsPartitionCron();
  startScheduleRuntimeCron();
  startDeviceStatusCron();
  startScheduleMidnightAbortCron();

  ensureNextMonthPartition().catch(err => {
    console.warn('[startup] device_logs partition check:', err.message);
  });

  runScheduleRuntimeCheck().catch(err => {
    console.warn('[startup] schedule runtime:', err.message);
  });

  const shutdown = async signal => {
    console.log(`\n${signal} received, shutting down...`);
    stopDeviceLogsPartitionCron();
    stopScheduleRuntimeCron();
    stopDeviceStatusCron();
    stopScheduleMidnightAbortCron();
    stopDailyMetricsCron();
    stopLiveDataCron();
    await stopMqttService();
    server.close();
    await pool.end();
    await closeRedis();
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
