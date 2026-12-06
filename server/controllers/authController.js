const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ClassGroup = require('../models/ClassGroup');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { logAudit } = require('../utils/auditLogger');

const signToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const sanitizeUser = (userDoc) => ({
  _id: userDoc._id,
  name: userDoc.name,
  email: userDoc.email,
  role: userDoc.role,
  classId: userDoc.classId,
  isActive: userDoc.isActive,
  bio: userDoc.bio || '',
  phone: userDoc.phone || '',
  createdAt: userDoc.createdAt,
});

exports.register = asyncHandler(async (req, res, next) => {
  const { name, email, password, classId } = req.body;

  if (!name || !email || !password) {
    return next(new AppError('Name, email, and password are required.', 400));
  }
  if (String(password).length < 6) {
    return next(new AppError('Password must be at least 6 characters long.', 400));
  }
  if (!classId) {
    return next(new AppError('Please select your class or batch.', 400));
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    return next(new AppError('An account with this email already exists.', 409));
  }

  const classGroup = await ClassGroup.findOne({ _id: classId, isActive: true });
  if (!classGroup) {
    return next(new AppError('Selected class/batch is invalid or inactive.', 400));
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'student', // Self-registration is strictly student; admins promote roles
    classId: classGroup._id,
  });

  await user.populate('classId', 'name code');

  await logAudit({
    userId: user._id,
    action: 'REGISTER',
    severity: 'info',
    metadata: { email: user.email, classCode: classGroup.code },
    req,
  });

  const token = signToken(user._id);

  res.status(201).json({
    success: true,
    message: 'Account created successfully.',
    token,
    user: sanitizeUser(user),
  });
});

exports.login = asyncHandler(async (req, res, next) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return next(new AppError('Please provide both email and password.', 400));
  }

  const user = await User.findOne({ email: String(email).trim().toLowerCase() })
    .select('+passwordHash')
    .populate('classId', 'name code');

  if (!user || !(await user.matchPassword(password))) {
    return next(new AppError('Invalid email or password.', 401));
  }

  if (!user.isActive) {
    return next(
      new AppError('This account has been deactivated. Contact an administrator.', 403)
    );
  }

  await logAudit({
    userId: user._id,
    action: 'LOGIN',
    severity: 'info',
    metadata: { role: user.role },
    req,
  });

  const token = signToken(user._id);

  res.status(200).json({
    success: true,
    token,
    user: sanitizeUser(user),
  });
});

exports.getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    user: sanitizeUser(req.user),
  });
});

exports.updateProfile = asyncHandler(async (req, res, next) => {
  const { name, bio, phone, currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id)
    .select('+passwordHash')
    .populate('classId', 'name code');

  if (!user) {
    return next(new AppError('User not found.', 404));
  }

  if (name !== undefined) {
    const trimmed = String(name).trim();
    if (trimmed.length < 2) {
      return next(new AppError('Name must be at least 2 characters.', 400));
    }
    user.name = trimmed;
  }

  if (bio !== undefined) user.bio = String(bio).trim();
  if (phone !== undefined) user.phone = String(phone).trim();

  if (newPassword) {
    if (!currentPassword) {
      return next(new AppError('Current password is required to set a new password.', 400));
    }
    const valid = await user.matchPassword(currentPassword);
    if (!valid) {
      return next(new AppError('Current password is incorrect.', 401));
    }
    if (String(newPassword).length < 6) {
      return next(new AppError('New password must be at least 6 characters long.', 400));
    }
    user.passwordHash = await bcrypt.hash(newPassword, 10);
  }

  await user.save();

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully.',
    user: sanitizeUser(user),
  });
});

exports.forgotPassword = asyncHandler(async (req, res, next) => {
  const { email } = req.body;
  if (!email) {
    return next(new AppError('Email address is required.', 400));
  }

  const user = await User.findOne({ email: String(email).trim().toLowerCase() });
  if (!user) {
    // Return uniform success message to avoid account enumeration, without token
    return res.status(200).json({
      success: true,
      message: 'If an account matches this email, a password reset code has been generated.',
    });
  }

  const rawCode = crypto.randomInt(100000, 999999).toString();
  const hashedToken = crypto.createHash('sha256').update(rawCode).digest('hex');

  user.resetPasswordToken = hashedToken;
  user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
  await user.save({ validateBeforeSave: false });

  res.status(200).json({
    success: true,
    message: 'Password reset code generated (valid for 15 minutes).',
    // Returned in development/capstone demo mode because external SMTP is not configured
    demoResetCode: process.env.NODE_ENV !== 'production' ? rawCode : undefined,
  });
});

exports.resetPassword = asyncHandler(async (req, res, next) => {
  const { email, token, newPassword } = req.body;
  if (!email || !token || !newPassword) {
    return next(new AppError('Email, reset code, and new password are required.', 400));
  }
  if (String(newPassword).length < 6) {
    return next(new AppError('New password must be at least 6 characters.', 400));
  }

  const hashedToken = crypto.createHash('sha256').update(String(token).trim()).digest('hex');

  const user = await User.findOne({
    email: String(email).trim().toLowerCase(),
    resetPasswordToken: hashedToken,
    resetPasswordExpires: { $gt: new Date() },
  }).select('+resetPasswordToken +resetPasswordExpires');

  if (!user) {
    return next(new AppError('Invalid or expired password reset code.', 400));
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.resetPasswordToken = null;
  user.resetPasswordExpires = null;
  await user.save();

  await logAudit({
    userId: user._id,
    action: 'PASSWORD_RESET',
    severity: 'info',
    metadata: { email: user.email },
    req,
  });

  res.status(200).json({
    success: true,
    message: 'Password has been reset successfully. You may now log in.',
  });
});
