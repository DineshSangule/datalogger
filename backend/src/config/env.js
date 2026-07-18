const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3000),
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'datalogger',
  },
  jwt: {
    secret: required('JWT_SECRET', 'datalogger-secret-change-me'),
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  },
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:4200')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean),
  logLevel: process.env.LOG_LEVEL || 'info',
  appTimezone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
  appTzOffset: process.env.APP_TZ_OFFSET || '+05:30',
  mqtt: {
    enabled: process.env.MQTT_ENABLED === 'true' || Boolean(process.env.MQTT_USERNAME),
    host: process.env.MQTT_HOST || 'localhost',
    port: Number(process.env.MQTT_PORT || 1883),
    protocol: process.env.MQTT_PROTOCOL || 'mqtt',
    username: process.env.MQTT_USERNAME || '',
    password: process.env.MQTT_PASSWORD || '',
    topicPrefix: process.env.MQTT_TOPIC_PREFIX || 'datalogger',
  },
};

module.exports = env;
