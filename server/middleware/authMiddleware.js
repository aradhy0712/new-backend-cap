const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const protect = asyncHandler(async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return next(new AppError('Authentication required. Please log in.', 401));
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return next(new AppError('Invalid or expired authentication token.', 401));
  }

  const user = await User.findById(decoded.id).populate('classId', 'name code');
  if (!user) {
    return next(new AppError('The account belonging to this token no longer exists.', 401));
  }

  if (!user.isActive) {
    return next(
      new AppError('Your account has been deactivated. Contact an administrator.', 403)
    );
  }

  req.user = user;
  next();
});

module.exports = { protect };
