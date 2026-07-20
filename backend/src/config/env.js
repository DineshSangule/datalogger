const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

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
    database: process.env.DB_NAME || 'datalogger',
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
  cronLiveDataSave: process.env.CRON_LIVE_DATA_SAVE || '*/15 * * * *',
  cronDailyMetrics: process.env.CRON_DAILY_METRICS || '5 0 * * *',
  cronReadingsPartition: process.env.CRON_READINGS_PARTITION || '0 1 * * *',
  gatewayOfflineSeconds: Number(process.env.GATEWAY_OFFLINE_SECONDS || 120),
  mqtt: {
    enabled: Boolean(process.env.MQTT_USERNAME),
    host: process.env.MQTT_HOST || 'mc.agromationindia.com',
    port: Number(process.env.MQTT_PORT || 20011),
    protocol: process.env.MQTT_PROTOCOL || 'mqtt',
    username: process.env.MQTT_USERNAME || '',
    password: process.env.MQTT_PASSWORD || '',
    topicPrefix: process.env.MQTT_TOPIC_PREFIX || 'datalogger',
  },
};

module.exports = env;
