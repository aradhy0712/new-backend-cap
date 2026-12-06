const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    examId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exam',
      default: null,
    },
    attemptId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ExamAttempt',
      default: null,
    },
    action: {
      type: String,
      required: true,
      enum: [
        'LOGIN',
        'REGISTER',
        'PASSWORD_RESET',
        'EXAM_PUBLISHED',
        'EXAM_STARTED',
        'TAB_SWITCH',
        'WINDOW_BLUR',
        'COPY_ATTEMPT',
        'AUTO_SUBMITTED',
        'MANUAL_SUBMITTED',
        'EVALUATED',
        'USER_UPDATED',
        'CLASS_UPDATED',
      ],
    },
    severity: {
      type: String,
      enum: ['info', 'warning', 'critical'],
      default: 'info',
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    ipAddress: {
      type: String,
      default: '',
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false,
  }
);

auditLogSchema.index({ timestamp: -1 });
auditLogSchema.index({ examId: 1, action: 1 });
auditLogSchema.index({ attemptId: 1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
