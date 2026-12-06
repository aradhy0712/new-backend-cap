const ClassGroup = require('../models/ClassGroup');
const User = require('../models/User');
const Exam = require('../models/Exam');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { logAudit } = require('../utils/auditLogger');

exports.getPublicClasses = asyncHandler(async (req, res) => {
  const classes = await ClassGroup.find({ isActive: true })
    .select('_id name code description')
    .sort({ name: 1 })
    .lean();

  res.status(200).json({
    success: true,
    classes,
  });
});

exports.listClasses = asyncHandler(async (req, res) => {
  const classes = await ClassGroup.find()
    .populate('createdBy', 'name email')
    .sort({ createdAt: -1 })
    .lean();

  const [studentCounts, examCounts] = await Promise.all([
    User.aggregate([
      { $match: { role: 'student', classId: { $ne: null } } },
      { $group: { _id: '$classId', count: { $sum: 1 } } },
    ]),
    Exam.aggregate([{ $group: { _id: '$classId', count: { $sum: 1 } } }]),
  ]);

  const studentMap = new Map(studentCounts.map((s) => [s._id.toString(), s.count]));
  const examMap = new Map(examCounts.map((e) => [e._id.toString(), e.count]));

  const enriched = classes.map((cls) => ({
    ...cls,
    studentCount: studentMap.get(cls._id.toString()) || 0,
    examCount: examMap.get(cls._id.toString()) || 0,
  }));

  res.status(200).json({
    success: true,
    count: enriched.length,
    classes: enriched,
  });
});

exports.createClass = asyncHandler(async (req, res, next) => {
  const { name, code, description = '' } = req.body;
  if (!name || !code) {
    return next(new AppError('Class name and code are required.', 400));
  }

  const normalizedCode = String(code).trim().toUpperCase();
  const exists = await ClassGroup.findOne({ code: normalizedCode });
  if (exists) {
    return next(new AppError(`Class code "${normalizedCode}" already exists.`, 409));
  }

  const cls = await ClassGroup.create({
    name: String(name).trim(),
    code: normalizedCode,
    description: String(description).trim(),
    createdBy: req.user._id,
  });

  await logAudit({
    userId: req.user._id,
    action: 'CLASS_UPDATED',
    severity: 'info',
    metadata: { operation: 'CREATE', classId: cls._id, code: cls.code },
    req,
  });

  res.status(201).json({
    success: true,
    message: 'Class created successfully.',
    classGroup: cls,
  });
});

exports.updateClass = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const { name, code, description, isActive } = req.body;

  const cls = await ClassGroup.findById(id);
  if (!cls) {
    return next(new AppError('Class not found.', 404));
  }

  if (name !== undefined) cls.name = String(name).trim();
  if (code !== undefined) cls.code = String(code).trim().toUpperCase();
  if (description !== undefined) cls.description = String(description).trim();
  if (isActive !== undefined) cls.isActive = Boolean(isActive);

  await cls.save();

  await logAudit({
    userId: req.user._id,
    action: 'CLASS_UPDATED',
    severity: 'info',
    metadata: { operation: 'UPDATE', classId: cls._id, code: cls.code },
    req,
  });

  res.status(200).json({
    success: true,
    message: 'Class updated successfully.',
    classGroup: cls,
  });
});

exports.deleteClass = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const cls = await ClassGroup.findById(id);
  if (!cls) {
    return next(new AppError('Class not found.', 404));
  }

  const [students, exams] = await Promise.all([
    User.countDocuments({ classId: cls._id }),
    Exam.countDocuments({ classId: cls._id }),
  ]);

  if (students > 0 || exams > 0) {
    return next(
      new AppError(
        `Cannot delete class "${cls.name}" because it has ${students} student(s) and ${exams} exam(s) assigned.`,
        409
      )
    );
  }

  await cls.deleteOne();

  await logAudit({
    userId: req.user._id,
    action: 'CLASS_UPDATED',
    severity: 'warning',
    metadata: { operation: 'DELETE', code: cls.code },
    req,
  });

  res.status(200).json({
    success: true,
    message: 'Class deleted successfully.',
  });
});
