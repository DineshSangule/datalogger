require('dotenv').config();

function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3001),
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'phmc',
  },
  redis: {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: Number(process.env.REDIS_PORT || 6379),
    password: process.env.REDIS_PASSWORD || undefined,
  },
  jwt: {
    secret: required('JWT_SECRET', 'dev-secret-change-me'),
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  },
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:4200')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean),
  rateLimit: {
    windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000),
    max: Number(process.env.RATE_LIMIT_MAX || 1000),
  },
  appTimezone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
  appTzOffset: process.env.APP_TZ_OFFSET || '+05:30',
  liveDataTtlSeconds: Number(process.env.LIVE_DATA_TTL_SECONDS || 900),
  runtimeSessionTtlSeconds: Number(process.env.RUNTIME_SESSION_TTL_SECONDS || 120),
  cronLiveDataSave: process.env.CRON_LIVE_DATA_SAVE || '*/15 * * * *',
  cronDailyMetricsRollup: process.env.CRON_DAILY_METRICS_ROLLUP || '*/15 * * * *',
  /** Midnight — ensure device_logs has a partition for next month */
  cronDeviceLogsPartition: process.env.CRON_DEVICE_LOGS_PARTITION || '0 0 * * *',
  cronScheduleRuntime: process.env.CRON_SCHEDULE_RUNTIME || '*/1 * * * *',
  /** Midnight (APP_TIMEZONE) — abort hold / idle-pending schedule runtime rows */
  cronScheduleMidnightAbort: process.env.CRON_SCHEDULE_MIDNIGHT_ABORT || '0 0 * * *',
  mqtt: {
    enabled: Boolean(process.env.MQTT_USERNAME),
    host: process.env.MQTT_HOST || 'mc.agromationindia.com',
    port: Number(process.env.MQTT_PORT || 20011),
    protocol: process.env.MQTT_PROTOCOL || 'mqtt',
    username: process.env.MQTT_USERNAME || '',
    password: process.env.MQTT_PASSWORD || '',
    topicPrefix: process.env.MQTT_TOPIC_PREFIX || 'vidani/mc',
  },
};

module.exports = env;
