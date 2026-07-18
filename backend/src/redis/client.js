const { createClient } = require('redis');
const env = require('../config/env');

let client;

async function getRedis() {
  if (client?.isOpen) {
    return client;
  }

  client = createClient({
    socket: {
      host: env.redis.host,
      port: env.redis.port,
    },
    password: env.redis.password || undefined,
  });

  client.on('error', err => {
    console.error('[redis]', err.message);
  });

  await client.connect();
  return client;
}

async function closeRedis() {
  if (client?.isOpen) {
    await client.quit();
  }
}

module.exports = { getRedis, closeRedis };
