const express = require('express');
const { 
  adminLogin,
  changeAdminPassword,
  getAdminDashboard,
  getUsers,
  getUser,
  updateUser,
  deleteUser,
  resetUserChatId,
  resendPaymentUrl,
  getInvoices,
  updateInvoice,
  getMessageTemplates,
  updateMessageTemplate
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// Public admin login route
router.route('/login').post(adminLogin);

// Private admin routes
router.route('/change-password').put(protect, authorize('admin'), changeAdminPassword);
router.route('/dashboard').get(protect, authorize('admin'), getAdminDashboard);

// User management routes
router.route('/users').get(protect, authorize('admin'), getUsers);
router.route('/users/:id').get(protect, authorize('admin'), getUser);
router.route('/users/:id').put(protect, authorize('admin'), updateUser);
router.route('/users/:id').delete(protect, authorize('admin'), deleteUser);
router.route('/users/:id/reset-chat-id').put(protect, authorize('admin'), resetUserChatId);
router.route('/users/:id/resend-payment').post(protect, authorize('admin'), resendPaymentUrl);

// Invoice management routes
router.route('/invoices').get(protect, authorize('admin'), getInvoices);
router.route('/invoices/:id').put(protect, authorize('admin'), updateInvoice);

// Template management routes
router.route('/templates').get(protect, authorize('admin'), getMessageTemplates);
router.route('/templates/:name').put(protect, authorize('admin'), updateMessageTemplate);

// Bot management routes
router.route('/bot').get(protect, authorize('admin'), getBotSettings);
router.route('/bot').put(protect, authorize('admin'), updateBotSettings);

module.exports = router;