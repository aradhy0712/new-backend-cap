const AuditLog = require('../models/AuditLog');
const Exam = require('../models/Exam');
const asyncHandler = require('../utils/asyncHandler');

exports.getAuditLogs = asyncHandler(async (req, res) => {
  const { action, severity, examId, attemptId, page = 1, limit = 50 } = req.query;
  const filter = {};

  if (req.user.role === 'teacher') {
    const teacherExams = await Exam.find({ createdBy: req.user._id }).select('_id').lean();
    const allowedExamIds = teacherExams.map((e) => e._id);
    if (examId) {
      const isAllowed = allowedExamIds.some((id) => id.toString() === examId);
      if (!isAllowed) {
        return res.status(200).json({
          success: true,
          logs: [],
          total: 0,
          page: 1,
          pages: 1,
        });
      }
      filter.examId = examId;
    } else {
      filter.examId = { $in: allowedExamIds };
    }
  } else if (examId) {
    filter.examId = examId;
  }

  if (attemptId) filter.attemptId = attemptId;
  if (action) filter.action = action;
  if (severity && ['info', 'warning', 'critical'].includes(severity)) {
    filter.severity = severity;
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 50));
  const skip = (pageNum - 1) * limitNum;

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('userId', 'name email role')
      .populate('examId', 'title')
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    total,
    page: pageNum,
    pages: Math.max(1, Math.ceil(total / limitNum)),
    logs,
  });
});
