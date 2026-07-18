/** MQTT data cache: `phmc:last_updated:<imei>` → `{ last_updated, data }` */
const PHMC_LAST_UPDATED_PREFIX = 'phmc:last_updated:';
const PHMC_LIVE_PREFIX = 'phmc:live:';
const PHMC_LIVE_INDEX = 'phmc:live:index';
const AUTH_TOKEN_PREFIX = 'auth:token:';
const RATE_LIMIT_PREFIX = 'ratelimit:';

/** @deprecated use phmcLiveKey */
const LIVE_DEVICE_PREFIX = PHMC_LIVE_PREFIX;
/** @deprecated use PHMC_LIVE_INDEX */
const LIVE_DEVICE_INDEX = PHMC_LIVE_INDEX;

function phmcLastUpdatedKey(imei) {
  return `${PHMC_LAST_UPDATED_PREFIX}${imei}`;
}

function phmcLiveKey(hwid) {
  return `${PHMC_LIVE_PREFIX}${hwid}`;
}

function liveDeviceKey(hwidOrDeviceId) {
  return phmcLiveKey(hwidOrDeviceId);
}

function authTokenKey(jti) {
  return `${AUTH_TOKEN_PREFIX}${jti}`;
}

function rateLimitKey(ip, routeKey) {
  return `${RATE_LIMIT_PREFIX}${ip}:${routeKey}`;
}

/** Active pump run session: `runtime:<hwid>` */
function deviceRuntimeKey(hwid) {
  return `runtime:${hwid}`;
}

module.exports = {
  PHMC_LAST_UPDATED_PREFIX,
  PHMC_LIVE_PREFIX,
  PHMC_LIVE_INDEX,
  LIVE_DEVICE_PREFIX,
  LIVE_DEVICE_INDEX,
  AUTH_TOKEN_PREFIX,
  RATE_LIMIT_PREFIX,
  phmcLastUpdatedKey,
  phmcLiveKey,
  liveDeviceKey,
  authTokenKey,
  rateLimitKey,
  deviceRuntimeKey,
};
rateLimitKey,
};
