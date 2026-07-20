const createApp = require('./app');
const env = require('./config/env');
const { pool } = require('./db/pool');
const { getRedis, closeRedis } = require('./redis/client');
const { startLiveDataCron, stopLiveDataCron } = require('./cron/saveLiveData.cron');
const { startDailyMetricsCron, stopDailyMetricsCron } = require('./cron/dailyMetrics.cron');
const {
  startReadingsPartitionCron,
  stopReadingsPartitionCron,
} = require('./cron/ensureReadingsPartition.cron');
const { startMqttService, stopMqttService } = require('./services/mqtt.service');
const { ensureNextMonthPartition } = require('./services/sensorReadingsPartition.service');

async function start() {
  // Test DB connection
  await pool.query('SELECT 1');
  // Initialize Redis
  await getRedis();

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`Datalogger API listening on http://localhost:${env.port}`);
  });

  // Start background services and cron schedulers
  startMqttService();
  startLiveDataCron();
  startDailyMetricsCron();
  startReadingsPartitionCron();

  // Run start check for partitions
  ensureNextMonthPartition().catch(err => {
    console.warn('[startup] sensor_readings partition check:', err.message);
  });

  const shutdown = async signal => {
    console.log(`\n${signal} received, shutting down...`);
    stopReadingsPartitionCron();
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
