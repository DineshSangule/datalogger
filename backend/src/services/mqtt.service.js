const mqtt = require('mqtt');
const env = require('../config/env');
const liveDataService = require('./liveData.service');
const { getRedis } = require('../redis/client');
const { phmcLastUpdatedKey } = require('../utils/keys');
const { formatLocalDateTime } = require('../utils/timezone.util');

const PUMP_ON_COMMAND = JSON.stringify({
  type: 'control',
  id: 1,
  key: 1,
  value: 1,
});

const PUMP_OFF_COMMAND = JSON.stringify({
  type: 'control',
  id: 1,
  key: 1,
  value: 0,
});

let client;

function parseTopic(topic) {
  const prefix = env.mqtt.topicPrefix;
  const pattern = new RegExp(
    `^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/([^/]+)/(data|config|notify)$`,
  );
  const match = topic.match(pattern);
  if (!match) {
    return null;
  }
  return { hwid: match[1], channel: match[2] };
}

async function handleMessage(topic, raw) {
  const parsed = parseTopic(topic);
  if (!parsed) {
    return;
  }

  let payload;
  try {
    payload = JSON.parse(raw);
    payload.isNotify = topic.includes('/notify')

  } catch {
    console.warn('[mqtt] Invalid JSON on', topic);
    return;
  }

  try {
    if (parsed.channel === 'data') {
      await liveDataService.cacheDeviceMqttData(parsed.hwid, payload);
    }
    else if (parsed.channel === 'notify') {
      //  console.log(`notify data:`, payload);
      const redis = await getRedis();
      const record = {
        last_updated: formatLocalDateTime(),
        data: payload,
      };
      await redis.setEx(
        `${phmcLastUpdatedKey(parsed.hwid)}:notify`,
        100, // 5 minutes TTL
        JSON.stringify(record)
      );
    }

  } catch (err) {
    if (err.statusCode === 404) {
      // console.warn(`[mqtt] Unknown device hwid=${parsed.hwid} (${topic})`);
      return;
    }
    console.error('[mqtt] Failed to cache message:', err.message);
  }
}

function startMqttService() {
  if (!env.mqtt.enabled) {
    console.log('[mqtt] Skipped (set MQTT_USERNAME to enable)');
    return null;
  }

  if (client) {
    return client;
  }

  const { host, port, protocol, username, password, topicPrefix } = env.mqtt;
  const brokerUrl = `${protocol}://${host}:${port}`;

  console.log('[mqtt] Connecting to:', brokerUrl, username, password, topicPrefix);

  client = mqtt.connect(brokerUrl, {
    username,
    password,
    reconnectPeriod: 5000,
    connectTimeout: 30_000,
  });

  client.on('connect', () => {
    const dataTopic = `${topicPrefix}/+/data`;
    const configTopic = `${topicPrefix}/+/config`;
    const notifyTopic = `${topicPrefix}/+/notify`;
    client.subscribe([dataTopic, configTopic, notifyTopic], err => {
      if (err) {
        console.error('[mqtt] Subscribe failed:', err.message);
        return;
      }
      console.log(`[mqtt] Connected to ${brokerUrl}`);
      console.log(`[mqtt] Subscribed: ${dataTopic}, ${configTopic}, ${notifyTopic}`);
    });
  });

  client.on('message', (topic, buffer) => {
    // console.log('[mqtt] Message received:', topic, buffer.toString('utf8'));
    handleMessage(topic, buffer.toString('utf8')).catch(err => {
      console.error('[mqtt] Message handler error:', err.message);
    });
  });

  client.on('error', err => {
    console.error('[mqtt]', err.message);
  });

  client.on('reconnect', () => {
    console.log('[mqtt] Reconnecting…');
  });

  return client;
}

async function stopMqttService() {
  if (!client) {
    return;
  }

  await new Promise(resolve => {
    client.end(false, {}, () => resolve());
  });
  client = null;
}

function publishPumpControl(hwid, on) {
  if (!client?.connected || !hwid) {
    return false;
  }
  const topic = `${env.mqtt.topicPrefix}/${hwid}`;
  client.publish(topic, on ? PUMP_ON_COMMAND : PUMP_OFF_COMMAND);
  return true;
}


function isMqttConnected() {
  return Boolean(client?.connected);
}

module.exports = {
  startMqttService,
  stopMqttService,
  parseTopic,
  publishPumpControl,
  isMqttConnected,
};