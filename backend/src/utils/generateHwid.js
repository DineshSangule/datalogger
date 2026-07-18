const crypto = require('crypto');

function generateHwid() {
  return crypto.randomBytes(16).toString('hex');
}

module.exports = { generateHwid };
