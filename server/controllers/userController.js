const bcrypt = require('bcrypt');
const User = require('../models/User');
const ClassGroup = require('../models/ClassGroup');
const ExamAttempt = require('../models/ExamAttempt');
const Exam = require('../models/Exam');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { logAudit } = require('../utils/auditLogger');

exports.listUsers = asyncHandler(async (req, res) => {
  const { role, classId, isActive, search } = req.query;
  const filter = {};

  if (role && ['admin', 'teacher', 'student'].includes(role)) {
    filter.role = role;
  }
  if (classId) {
    filter.classId = classId;
  }
  if (isActive === 'true' || isActive === 'false') {
    filter.isActive = isActive === 'true';
  }
  if (search) {
    const regex = new RegExp(String(search).trim(), 'i');
    filter.$or = [{ name: regex }, { email: regex }];
  }

  const users = await User.find(filter)
    .populate('classId', 'name code')
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    count: users.length,
    users,
  });
});

exports.createUser = asyncHandler(async (req, res, next) => {
  const { name, email, password, role = 'student', classId = null } = req.body;

  if (!name || !email || !password) {
    return next(new AppError('Name, email, and password are required.', 400));
  }
  if (!['admin', 'teacher', 'student'].includes(role)) {
    return next(new AppError('Invalid role specified.', 400));
  }
  if (String(password).length < 6) {
    return next(new AppError('Password must be at least 6 characters.', 400));
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const exists = await User.findOne({ email: normalizedEmail });
  if (exists) {
    return next(new AppError('A user with this email already exists.', 409));
  }

  if (classId) {
    const cls = await ClassGroup.findById(classId);
    if (!cls) {
      return next(new AppError('Selected class/batch does not exist.', 400));
    }
  } else if (role === 'student') {
    return next(new AppError('Students must be assigned to a class/batch.', 400));
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const created = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    passwordHash,
    role,
    classId: classId || null,
  });

  await created.populate('classId', 'name code');

  await logAudit({
    userId: req.user._id,
    action: 'USER_UPDATED',
    severity: 'info',
    metadata: { operation: 'CREATE', targetUserId: created._id, role },
    req,
  });

  const userObj = created.toObject();
  delete userObj.passwordHash;

  res.status(201).json({
    success: true,
    message: 'User created successfully.',
    user: userObj,
  });
});

exports.updateUser = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const { name, role, classId, isActive } = req.body;

  const user = await User.findById(id);
  if (!user) {
    return next(new AppError('User not found.', 404));
  }

  // Prevent admin self-lockout
  if (user._id.toString() === req.user._id.toString()) {
    if (isActive === false) {
      return next(new AppError('You cannot deactivate your own active admin account.', 400));
    }
    if (role && role !== 'admin') {
      return next(new AppError('You cannot demote your own admin role.', 400));
    }
  }

  if (name !== undefined) user.name = String(name).trim();
  if (role !== undefined) {
    if (!['admin', 'teacher', 'student'].includes(role)) {
      return next(new AppError('Invalid role specified.', 400));
    }
    user.role = role;
  }
  if (classId !== undefined) {
    if (classId === null || classId === '') {
      user.classId = null;
    } else {
      const cls = await ClassGroup.findById(classId);
      if (!cls) return next(new AppError('Class/batch not found.', 400));
      user.classId = cls._id;
    }
  }
  if (isActive !== undefined) {
    user.isActive = Boolean(isActive);
  }

  await user.save();
  await user.populate('classId', 'name code');

  await logAudit({
    userId: req.user._id,
    action: 'USER_UPDATED',
    severity: 'info',
    metadata: {
      operation: 'UPDATE',
      targetUserId: user._id,
      role: user.role,
      isActive: user.isActive,
    },
    req,
  });

  res.status(200).json({
    success: true,
    message: 'User updated successfully.',
    user,
  });
});

exports.deleteUser = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  if (id === req.user._id.toString()) {
    return next(new AppError('You cannot delete your own account.', 400));
  }

  const user = await User.findById(id);
  if (!user) {
    return next(new AppError('User not found.', 404));
  }

  const [attemptCount, examCount] = await Promise.all([
    ExamAttempt.countDocuments({ studentId: user._id }),
    Exam.countDocuments({ createdBy: user._id }),
  ]);

  if (attemptCount > 0 || examCount > 0) {
    return next(
      new AppError(
        'Cannot delete user with existing exam or attempt records. Deactivate the account instead.',
        409
      )
    );
  }

  await user.deleteOne();

  await logAudit({
    userId: req.user._id,
    action: 'USER_UPDATED',
    severity: 'warning',
    metadata: { operation: 'DELETE', targetEmail: user.email },
    req,
  });

  res.status(200).json({
    success: true,
    message: 'User deleted permanently.',
  });
});
