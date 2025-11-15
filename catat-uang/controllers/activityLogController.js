const ActivityLog = require('../models/ActivityLog');
const User = require('../models/User');
const ErrorResponse = require('../utils/ErrorResponse');

// @desc    Get user activity logs
// @route   GET /api/activity-logs
// @access  Private
exports.getActivityLogs = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    // Get date range from query params (optional)
    const { startDate, endDate, action } = req.query;
    
    let filter = { user_id: req.user.id };
    
    if (startDate && endDate) {
      filter.createdAt = { 
        $gte: new Date(startDate), 
        $lte: new Date(endDate) 
      };
    }
    
    if (action) {
      filter.action = action;
    }

    const activityLogs = await ActivityLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    // Get total count for pagination
    const total = await ActivityLog.countDocuments(filter);

    res.status(200).json({
      success: true,
      count: activityLogs.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      data: activityLogs
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single activity log
// @route   GET /api/activity-logs/:id
// @access  Private
exports.getActivityLog = async (req, res, next) => {
  try {
    const activityLog = await ActivityLog.findOne({
      _id: req.params.id,
      user_id: req.user.id
    });

    if (!activityLog) {
      return next(new ErrorResponse('Activity log not found', 404));
    }

    res.status(200).json({
      success: true,
      data: activityLog
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create activity log (for internal use)
// @route   POST /api/activity-logs
// @access  Private
exports.createActivityLog = async (req, res, next) => {
  try {
    const { action, old_value, new_value } = req.body;

    const activityLog = await ActivityLog.create({
      user_id: req.user.id,
      action,
      old_value,
      new_value
    });

    res.status(201).json({
      success: true,
      data: activityLog
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get activity logs for admin (if user has admin access)
// @route   GET /api/admin/activity-logs
// @access  Private/Admin
exports.getAdminActivityLogs = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    // Get date range from query params (optional)
    const { startDate, endDate, action, userId } = req.query;
    
    let filter = {};
    
    if (startDate && endDate) {
      filter.createdAt = { 
        $gte: new Date(startDate), 
        $lte: new Date(endDate) 
      };
    }
    
    if (action) {
      filter.action = action;
    }
    
    if (userId) {
      filter.user_id = userId;
    }

    const activityLogs = await ActivityLog.find(filter)
      .populate('user_id', 'name email telegram_username')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    // Get total count for pagination
    const total = await ActivityLog.countDocuments(filter);

    res.status(200).json({
      success: true,
      count: activityLogs.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      data: activityLogs
    });
  } catch (error) {
    next(error);
  }
};