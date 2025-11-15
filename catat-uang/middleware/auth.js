const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AdminUser = require('../models/AdminUser');
const ErrorResponse = require('../utils/ErrorResponse');

exports.protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return next(new ErrorResponse('Not authorized to access this route', 401));
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Check if it's an admin token
    if (decoded.isAdmin) {
      // Get admin user from token
      req.user = await AdminUser.findById(decoded.id);
      req.isAdmin = true;
    } else {
      // Get regular user from token
      req.user = await User.findById(decoded.id);
      req.isAdmin = false;
    }

    if (!req.user) {
      return next(new ErrorResponse('No user found with this token', 401));
    }

    next();
  } catch (error) {
    return next(new ErrorResponse('Not authorized to access this route', 401));
  }
};

// Grant access to specific roles
exports.authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.isAdmin) {
      return next(new ErrorResponse('User role not authorized to access this route', 403));
    }

    if (!roles.includes('admin')) {
      return next(new ErrorResponse('User role not authorized to access this route', 403));
    }

    next();
  };
};