const AuditLog = require('../models/AuditLog');

const logAudit = async ({
  userId,
  examId = null,
  attemptId = null,
  action,
  severity = 'info',
  metadata = {},
  req = null,
}) => {
  try {
    const ipAddress = req
      ? req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || ''
      : '';

    return await AuditLog.create({
      userId,
      examId,
      attemptId,
      action,
      severity,
      metadata,
      ipAddress,
      timestamp: new Date(),
    });
  } catch (err) {
    // Audit logging should never crash primary operations, but log diagnostics
    console.error('AuditLog write error:', err.message);
    return null;
  }
};

module.exports = { logAudit };
