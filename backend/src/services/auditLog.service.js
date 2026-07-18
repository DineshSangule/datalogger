const { query } = require('../db/pool');

/**
 * Log an audit event to the database.
 */
async function logAudit({ userId, action, resource, resourceId, ip, details }) {
  try {
    await query(
      `INSERT INTO audit_logs (user_id, action, resource, resource_id, ip, details)
       VALUES (:user_id, :action, :resource, :resource_id, :ip, :details)`,
      {
        user_id: userId || null,
        action,
        resource: resource || null,
        resource_id: resourceId || null,
        ip: ip || null,
        details: details ? JSON.stringify(details) : null,
      }
    );
  } catch (err) {
    // Never block the main request if audit logging fails
    const { logger } = require('../utils/logger');
    logger.error('Audit log DB write failed: ' + err.message);
  }
}

/**
 * List recent audit logs with optional filters.
 */
async function listAuditLogs({ action, userId, limit = 100, offset = 0 } = {}) {
  const params = { limit, offset };
  let where = '';

  if (action) { where += ' AND action = :action'; params.action = action; }
  if (userId) { where += ' AND user_id = :userId'; params.userId = userId; }

  return query(
    `SELECT id, user_id, action, resource, resource_id, ip, details, created_at
     FROM audit_logs
     WHERE 1=1 ${where}
     ORDER BY created_at DESC
     LIMIT :limit OFFSET :offset`,
    params
  );
}

module.exports = { logAudit, listAuditLogs };
