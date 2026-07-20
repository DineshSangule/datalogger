// Redis key helpers — all scoped under "dl:" namespace
const DL_LIVE_PREFIX = 'dl:live:';           // dl:live:<hwid>
const DL_SENSOR_PREFIX = 'dl:sensor:';         // dl:sensor:<sensorId>:last
const DL_GATEWAY_CACHE_PREFIX = 'dl:gateway:';        // dl:gateway:<hwid>
const DL_SESSION_PREFIX = 'dl:session:';        // dl:session:<jti>
const DL_ACTIVITY_KEY = 'dl:activity';        // Redis list of recent events
const RATE_LIMIT_PREFIX = 'dl:ratelimit:';      // dl:ratelimit:<routeKey>:<ip>

function dlLiveKey(hwid) { return `${DL_LIVE_PREFIX}${hwid}`; }
function dlSensorLastKey(sensorId) { return `${DL_SENSOR_PREFIX}${sensorId}:last`; }
function dlGatewayKey(hwid) { return `${DL_GATEWAY_CACHE_PREFIX}${hwid}`; }
function authTokenKey(jti) { return `${DL_SESSION_PREFIX}${jti}`; }
function rateLimitKey(ip, routeKey) { return `${RATE_LIMIT_PREFIX}${routeKey}:${ip}`; }

module.exports = {
  DL_LIVE_PREFIX,
  DL_SENSOR_PREFIX,
  DL_GATEWAY_CACHE_PREFIX,
  DL_SESSION_PREFIX,
  DL_ACTIVITY_KEY,
  RATE_LIMIT_PREFIX,
  dlLiveKey,
  dlSensorLastKey,
  dlGatewayKey,
  authTokenKey,
  rateLimitKey,
};
