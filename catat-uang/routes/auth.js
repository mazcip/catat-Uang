const express = require('express');
const { register, connectTelegram, getMe, requestOTP, verifyOTP } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.route('/register').post(register);
router.route('/connect-telegram').post(connectTelegram);
router.route('/request-otp').post(requestOTP);
router.route('/verify-otp').post(verifyOTP);
router.route('/me').get(protect, getMe);

module.exports = router;