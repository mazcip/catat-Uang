const express = require('express');
const { 
  getDashboardData, 
  getMonthlyReport, 
  getWeeklyReport 
} = require('../controllers/dashboardController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.route('/dashboard').get(protect, getDashboardData);
router.route('/monthly-report').get(protect, getMonthlyReport);
router.route('/weekly-report').get(protect, getWeeklyReport);

module.exports = router;