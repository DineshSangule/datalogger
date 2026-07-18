const mqtt = require('mqtt');
const env = require('../config/env');
const { logger } = require('../utils/logger');

let client = null;
let io = null; // Socket.IO instance (injected after setup)

/**
 * Inject the Socket.IO instance so MQTT can broadcast to connected clients.
 */
function setSocketIO(socketIoInstance) {
  io = socketIoInstance;
}

/**
 * Parse incoming MQTT topic.
 * Expected format: {prefix}/{gatewayImei}/{channel}
 * channel: data | status | config
 */
function parseTopic(topic) {
  const prefix = env.mqtt.topicPrefix;
  const pattern = new RegExp(
    `^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/([^/]+)/(data|status|config)$`
  );
  const match = topic.match(pattern);
  if (match) return { imei: match[1], channel: match[2] };
  return null;
}

async function handleMessage(topic, rawBuffer) {
  const parsed = parseTopic(topic);
  if (!parsed) return;

  let payload;
  try {
    payload = JSON.parse(rawBuffer.toString('utf8'));
  } catch {
    logger.warn(`[mqtt] Invalid JSON on topic: ${topic}`);
    return;
  }

  logger.debug(`[mqtt] ${topic}`, { imei: parsed.imei, channel: parsed.channel });

  try {
    const { queryOne, query } = require('../db/pool');
    const sensorsService = require('./sensors.service');
    const telemetryService = require('./telemetry.service');

    // Find gateway by IMEI
    const gateway = await queryOne(`SELECT id FROM gateways WHERE imei = :imei`, { imei: parsed.imei });
    if (!gateway) return;

    if (parsed.channel === 'data') {
      // Update gateway status to online
      await query(`UPDATE gateways SET status = 'online', wifi_strength = :wifi WHERE id = :id`, {
        wifi: payload.wifi ?? payload.rssi ?? 0,
        id: gateway.id,
      });

      // Process sensor readings — expects payload.sensors = [{ slaveId, value }]
      if (Array.isArray(payload.sensors)) {
        for (const reading of payload.sensors) {
          const sensor = await queryOne(
            `SELECT id FROM sensors WHERE gateway_id = :gid AND slave_id = :sid`,
            { gid: gateway.id, sid: reading.slaveId }
          );
          if (sensor) {
            await sensorsService.updateSensorValue(sensor.id, reading.value);
            await telemetryService.pushReading(sensor.id, reading.value);

            // Broadcast live update to all connected clients
            if (io) {
              io.emit('sensor:update', { sensorId: sensor.id, value: reading.value, timestamp: new Date() });
            }
          }
        }
      }
    }

    if (parsed.channel === 'status') {
      const status = payload.online ? 'online' : 'offline';
      await query(`UPDATE gateways SET status = :status WHERE id = :id`, { status, id: gateway.id });
      if (io) {
        io.emit('gateway:status', { gatewayId: gateway.id, status });
      }
    }
  } catch (err) {
    logger.error('[mqtt] handleMessage error: ' + err.message);
  }
}

function startMqttService() {
  if (!env.mqtt.enabled) {
    logger.info('[mqtt] MQTT disabled (set MQTT_ENABLED=true to enable)');
    return null;
  }

  if (client) return client;

  const { host, port, protocol, username, password, topicPrefix } = env.mqtt;
  const brokerUrl = `${protocol}://${host}:${port}`;

  logger.info(`[mqtt] Connecting to ${brokerUrl}`);

  client = mqtt.connect(brokerUrl, {
    username: username || undefined,
    password: password || undefined,
    reconnectPeriod: 5000,
    connectTimeout: 30_000,
  });

  client.on('connect', () => {
    const topics = [
      `${topicPrefix}/+/data`,
      `${topicPrefix}/+/status`,
      `${topicPrefix}/+/config`,
    ];
    client.subscribe(topics, err => {
      if (err) { logger.error('[mqtt] Subscribe failed: ' + err.message); return; }
      logger.info(`[mqtt] Connected. Subscribed: ${topics.join(', ')}`);
    });
  });

  client.on('message', (topic, buffer) => {
    handleMessage(topic, buffer).catch(err => logger.error('[mqtt] Handler error: ' + err.message));
  });

  client.on('error', err => logger.error('[mqtt] ' + err.message));
  client.on('reconnect', () => logger.info('[mqtt] Reconnecting…'));

  return client;
}

async function stopMqttService() {
  if (!client) return;
  await new Promise(resolve => client.end(false, {}, resolve));
  client = null;
  logger.info('[mqtt] Disconnected');
}

function publishToGateway(imei, channel, payload) {
  if (!client?.connected) return false;
  const topic = `${env.mqtt.topicPrefix}/${imei}/${channel}`;
  client.publish(topic, JSON.stringify(payload));
  return true;
}

function isMqttConnected() {
  return Boolean(client?.connected);
}

module.exports = { startMqttService, stopMqttService, setSocketIO, publishToGateway, isMqttConnected };
