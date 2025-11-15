const express = require('express');
const { 
  getActivityLogs, 
  getActivityLog, 
  createActivityLog,
  getAdminActivityLogs
} = require('../controllers/activityLogController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.route('/')
  .get(protect, getActivityLogs)
  .post(protect, createActivityLog);

router.route('/:id')
  .get(protect, getActivityLog);

// Admin routes
router.route('/admin')
  .get(protect, authorize('admin'), getAdminActivityLogs);

module.exports = router;