const User = require('../models/User');
const ErrorResponse = require('../utils/ErrorResponse');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { sendTelegramMessage } = require('../services/telegramService');
const MessageTemplate = require('../models/MessageTemplate');

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res, next) => {
  try {
    const { name, email, telegram_username } = req.body;

    // Create user
    const user = await User.create({
      name,
      email,
      telegram_username,
      subscription_status: 'inactive'
    });

    // Generate connection token
    const connectionToken = crypto.randomBytes(32).toString('hex');
    
    // Send Telegram deep link for bot connection
    const deepLink = `${process.env.BASE_URL}/bot/connect/${connectionToken}`;
    
    // In a real app, you would send this to the user's Telegram if they're already connected
    // For now, we'll just return it
    res.status(201).json({
      success: true,
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          telegram_username: user.telegram_username
        },
        message: 'Please connect to our Telegram bot using this link: ' + deepLink
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Connect user to Telegram bot
// @route   POST /api/auth/connect-telegram
// @access  Public
exports.connectTelegram = async (req, res, next) => {
  try {
    const { token, chat_id, user_id } = req.body;

    // Find user by connection token (in a real app, you'd store the token in DB)
    // For this implementation, we'll just verify that the user exists and update chat_id
    const user = await User.findById(user_id);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    // Update user with chat_id
    user.chat_id = chat_id;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Telegram bot connected successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Request OTP via Telegram
// @route   POST /api/auth/request-otp
// @access  Public
exports.requestOTP = async (req, res, next) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    if (!user.chat_id) {
      return res.status(400).json({
        success: false,
        error: 'User has not connected to Telegram bot'
      });
    }

    // Generate OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString(); // 6 digit OTP
    const otpExpires = Date.now() + 10 * 60 * 1000; // OTP expires in 10 minutes

    // Save OTP to user
    user.otp = otp;
    user.otp_expires = otpExpires;
    await user.save();

    // Get OTP message template
    let otpMessage = `Your OTP code is: ${otp}. It will expire in 10 minutes.`;
    const template = await MessageTemplate.findOne({ name: 'otp_login' });
    if (template) {
      otpMessage = template.content.replace('{{otp}}', otp);
    }

    // Send OTP via Telegram
    await sendTelegramMessage(user.chat_id, otpMessage);

    res.status(200).json({
      success: true,
      message: 'OTP sent to your Telegram'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify OTP and login
// @route   POST /api/auth/verify-otp
// @access  Public
exports.verifyOTP = async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    const user = await User.findOne({
      email,
      otp,
      otp_expires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        error: 'Invalid or expired OTP'
      });
    }

    // Clear OTP
    user.otp = undefined;
    user.otp_expires = undefined;
    await user.save();

    // Create token
    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRE }
    );

    res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        telegram_username: user.telegram_username
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current logged in user
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);

    res.status(200).json({
      success: true,
      data: user
    });
  } catch (error) {
    next(error);
  }
};