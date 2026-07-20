const mqtt = require('mqtt');
const env = require('../config/env');
const { cacheLivePayload } = require('./liveData.service');

let client;

function parseTopic(topic) {
  // Try matching standard prefixless topic: <hwid>/<channel>
  let match = topic.match(/^([^/]+)\/(data|config|notify|cmd)$/);
  if (match) {
    return { hwid: match[1], channel: match[2] };
  }

  // Fallback: match with prefix if present, e.g., <prefix>/<hwid>/<channel>
  const prefix = env.mqtt.topicPrefix;
  if (prefix) {
    const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`^${escaped}\/([^/]+)\/(data|config|notify|cmd)$`);
    match = topic.match(pattern);
    if (match) {
      return { hwid: match[1], channel: match[2] };
    }
  }

  return null;
}

async function handleMessage(topic, rawStr) {
  const parsed = parseTopic(topic);
  if (!parsed) return;

  let payload;
  try {
    payload = JSON.parse(rawStr);
  } catch {
    console.warn('[mqtt] Invalid JSON on', topic);
    return;
  }

  const { hwid, channel } = parsed;

  try {
    if (channel === 'data') {
      await cacheLivePayload(hwid, payload);
    }
    console.log("[mqtt] Message on", topic, "payload", payload);

  } catch (err) {
    if (err.status === 404) return;
    console.error('[mqtt] Error handling message:', err.message);
  }
}

function startMqttService() {
  if (!env.mqtt.enabled) {
    console.log('[mqtt] Skipped — set MQTT_USERNAME in .env to enable');
    return null;
  }
  if (client) return client;

  const { host, port, protocol, username, password, topicPrefix } = env.mqtt;
  const brokerUrl = `${protocol}://${host}:${port}`;

  console.log(`[mqtt] Connecting to ${brokerUrl} (prefix: ${topicPrefix})`);

  client = mqtt.connect(brokerUrl, {
    username,
    password,
    reconnectPeriod: 5000,
    connectTimeout: 30_000,
  });

  client.on('connect', () => {
    const topics = [
      `+/data`,
    ];
    client.subscribe(topics, err => {
      if (err) {
        console.error('[mqtt] Subscribe error:', err.message);
        return;
      }
      console.log('[mqtt] Connected:', brokerUrl);
      console.log('[mqtt] Subscribed:', topics.join(', '));
    });
  });

  client.on('message', (topic, buffer) => {
    handleMessage(topic, buffer.toString('utf8')).catch(err =>
      console.error('[mqtt] Message handler error:', err.message)
    );
  });

  client.on('error', err => console.error('[mqtt]', err.message));
  client.on('reconnect', () => console.log('[mqtt] Reconnecting…'));

  return client;
}

async function stopMqttService() {
  if (!client) return;
  await new Promise(resolve => client.end(false, {}, resolve));
  client = null;
}

function publishCommand(hwid, command) {
  if (!client?.connected || !hwid) return false;
  const topic = env.mqtt.topicPrefix ? `${env.mqtt.topicPrefix}/${hwid}/cmd` : `${hwid}/cmd`;
  client.publish(topic, JSON.stringify(command));
  return true;
}

function isMqttConnected() {
  return Boolean(client?.connected);
}

module.exports = {
  startMqttService,
  stopMqttService,
  publishCommand,
  isMqttConnected,
  parseTopic,
};