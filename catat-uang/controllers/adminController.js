const AdminUser = require('../models/AdminUser');
const User = require('../models/User');
const Invoice = require('../models/Invoice');
const Transaction = require('../models/Transaction');
const MessageTemplate = require('../models/MessageTemplate');
const Bot = require('../models/Bot');
const { sendTelegramMessage, getBotInfo, setWebhook } = require('../services/telegramService');
const ErrorResponse = require('../utils/ErrorResponse');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

// @desc    Admin login
// @route   POST /api/admin/login
// @access  Public
exports.adminLogin = async (req, res, next) => {
  try {
    const { username, password } = req.body;

    // Validate required fields
    if (!username || !password) {
      return next(new ErrorResponse('Please provide username and password', 400));
    }

    // Check for admin user
    const adminUser = await AdminUser.findOne({ username }).select('+password');

    if (!adminUser) {
      return next(new ErrorResponse('Invalid credentials', 401));
    }

    // Check password
    const isMatch = await adminUser.matchPassword(password);

    if (!isMatch) {
      return next(new ErrorResponse('Invalid credentials', 401));
    }

    // Check if admin needs to change default password
    if (adminUser.username === 'admin' && password === 'admin') {
      return res.status(200).json({
        success: true,
        needPasswordChange: true,
        message: 'Please change your default password'
      });
    }

    // Create token
    const token = jwt.sign(
      { id: adminUser._id, isAdmin: true },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRE }
    );

    res.status(200).json({
      success: true,
      token,
      user: {
        id: adminUser._id,
        username: adminUser.username
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Change admin password
// @route   PUT /api/admin/change-password
// @access  Private
exports.changeAdminPassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    // Get admin user
    const adminUser = await AdminUser.findById(req.user.id).select('+password');

    if (!adminUser) {
      return next(new ErrorResponse('Admin user not found', 404));
    }

    // Check current password
    const isMatch = await adminUser.matchPassword(currentPassword);

    if (!isMatch) {
      return next(new ErrorResponse('Current password is incorrect', 400));
    }

    // Update password
    const salt = await bcrypt.genSalt(10);
    adminUser.password = await bcrypt.hash(newPassword, salt);
    await adminUser.save();

    res.status(200).json({
      success: true,
      message: 'Password updated successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get admin dashboard data
// @route   GET /api/admin/dashboard
// @access  Private
exports.getAdminDashboard = async (req, res, next) => {
  try {
    // Get summary statistics
    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ subscription_status: 'active' });
    const inactiveUsers = await User.countDocuments({ subscription_status: 'inactive' });
    
    const totalInvoices = await Invoice.countDocuments();
    const pendingInvoices = await Invoice.countDocuments({ status: 'pending' });
    const paidInvoices = await Invoice.countDocuments({ status: 'paid' });
    
    const totalTransactions = await Transaction.countDocuments();
    
    // Get recent activity
    const recentUsers = await User.find()
      .sort({ createdAt: -1 })
      .limit(5);
      
    const recentInvoices = await Invoice.find()
      .populate('user_id', 'name email')
      .sort({ createdAt: -1 })
      .limit(5);

    const adminDashboardData = {
      summary: {
        totalUsers,
        activeUsers,
        inactiveUsers,
        totalInvoices,
        pendingInvoices,
        paidInvoices,
        totalTransactions
      },
      recentActivity: {
        recentUsers,
        recentInvoices
      }
    };

    res.status(200).json({
      success: true,
      data: adminDashboardData
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all users
// @route   GET /api/admin/users
// @access  Private
exports.getUsers = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    // Get users with optional search
    const search = req.query.search || '';
    let query = {};
    
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { telegram_username: { $regex: search, $options: 'i' } }
      ];
    }

    const users = await User.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    // Get total count for pagination
    const total = await User.countDocuments(query);

    res.status(200).json({
      success: true,
      count: users.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      data: users
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single user
// @route   GET /api/admin/users/:id
// @access  Private
exports.getUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return next(new ErrorResponse('User not found', 404));
    }

    res.status(200).json({
      success: true,
      data: user
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user
// @route   PUT /api/admin/users/:id
// @access  Private
exports.updateUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return next(new ErrorResponse('User not found', 404));
    }

    // Update user fields
    const allowedFields = ['name', 'email', 'telegram_username', 'subscription_status', 'subscription_end'];
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        user[field] = req.body[field];
      }
    });

    await user.save();

    res.status(200).json({
      success: true,
      data: user
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete user
// @route   DELETE /api/admin/users/:id
// @access  Private
exports.deleteUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return next(new ErrorResponse('User not found', 404));
    }

    await user.remove();

    res.status(200).json({
      success: true,
      data: {}
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reset user chat_id
// @route   PUT /api/admin/users/:id/reset-chat-id
// @access  Private
exports.resetUserChatId = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return next(new ErrorResponse('User not found', 404));
    }

    // Store old chat_id for reference
    const oldChatId = user.chat_id;
    
    // Reset chat_id
    user.chat_id = undefined;
    await user.save();

    res.status(200).json({
      success: true,
      message: `Chat ID reset for user ${user.name}`,
      oldChatId: oldChatId
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Resend payment URL to user
// @route   POST /api/admin/users/:id/resend-payment
// @access  Private
exports.resendPaymentUrl = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return next(new ErrorResponse('User not found', 404));
    }

    if (!user.chat_id) {
      return next(new ErrorResponse('User does not have a connected Telegram account', 400));
    }

    // Find pending invoices for this user
    const pendingInvoice = await Invoice.findOne({
      user_id: user._id,
      status: 'pending'
    });

    if (!pendingInvoice) {
      return next(new ErrorResponse('No pending invoices found for this user', 400));
    }

    // Send payment URL to user via Telegram
    const message = `Please complete your payment: ${pendingInvoice.payment_url}`;
    await sendTelegramMessage(user.chat_id, message);

    res.status(200).json({
      success: true,
      message: `Payment URL resent to user ${user.name}`
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all invoices
// @route   GET /api/admin/invoices
// @access  Private
exports.getInvoices = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    // Get invoices with optional search
    const search = req.query.search || '';
    let query = {};
    
    if (search) {
      query.$or = [
        { order_id: { $regex: search, $options: 'i' } },
        { reference: { $regex: search, $options: 'i' } }
      ];
    }

    const invoices = await Invoice.find(query)
      .populate('user_id', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    // Get total count for pagination
    const total = await Invoice.countDocuments(query);

    res.status(200).json({
      success: true,
      count: invoices.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      data: invoices
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update invoice status
// @route   PUT /api/admin/invoices/:id
// @access  Private
exports.updateInvoice = async (req, res, next) => {
  try {
    const { status } = req.body;
    
    if (!status || !['pending', 'paid', 'expired', 'failed'].includes(status)) {
      return next(new ErrorResponse('Invalid status. Must be pending, paid, expired, or failed', 400));
    }

    const invoice = await Invoice.findById(req.params.id).populate('user_id', 'name email chat_id');

    if (!invoice) {
      return next(new ErrorResponse('Invoice not found', 404));
    }

    // Update status
    const oldStatus = invoice.status;
    invoice.status = status;
    await invoice.save();

    // If the status changed to paid and user exists
    if (status === 'paid' && oldStatus !== 'paid' && invoice.user_id) {
      // Update user subscription
      const user = await User.findById(invoice.user_id._id);
      if (user) {
        user.subscription_status = 'active';
        user.subscription_end = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days from now
        await user.save();
      }
    }

    res.status(200).json({
      success: true,
      data: invoice
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all message templates
// @route   GET /api/admin/templates
// @access  Private
exports.getMessageTemplates = async (req, res, next) => {
  try {
    const templates = await MessageTemplate.find({});

    res.status(200).json({
      success: true,
      data: templates
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update message template
// @route   PUT /api/admin/templates/:name
// @access  Private
exports.updateMessageTemplate = async (req, res, next) => {
  try {
    const { content } = req.body;

    const template = await MessageTemplate.findOne({ name: req.params.name });

    if (!template) {
      return next(new ErrorResponse('Template not found', 404));
    }

    // Update content
    template.content = content;
    await template.save();

    res.status(200).json({
      success: true,
      data: template
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current bot settings
// @route   GET /api/admin/bot
// @access  Private
exports.getBotSettings = async (req, res, next) => {
  try {
    const bot = await Bot.findOne({ active: true });

    if (!bot) {
      return next(new ErrorResponse('No active bot found', 404));
    }

    res.status(200).json({
      success: true,
      data: bot
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update bot settings
// @route   PUT /api/admin/bot
// @access  Private
exports.updateBotSettings = async (req, res, next) => {
  try {
    const { bot_token, bot_username } = req.body;

    if (!bot_token || !bot_username) {
      return next(new ErrorResponse('Bot token and username are required', 400));
    }

    // Validate bot token with Telegram API
    try {
      const botInfo = await getBotInfo(bot_token);
      if (!botInfo.ok) {
        return next(new ErrorResponse('Invalid bot token', 400));
      }
    } catch (error) {
      return next(new ErrorResponse('Error validating bot token: ' + error.message, 400));
    }

    // Get current active bot
    const currentBot = await Bot.findOne({ active: true });

    if (currentBot) {
      // Set current bot as inactive
      currentBot.active = false;
      await currentBot.save();
    }

    // Create new bot
    const newBot = await Bot.create({
      bot_token,
      bot_username,
      webhook_url: `${process.env.BASE_URL}/bot`,
      active: true
    });

    // Set webhook for the new bot
    try {
      await setWebhook(`${process.env.BASE_URL}/bot`, bot_token);
    } catch (error) {
      console.error('Error setting webhook:', error.message);
      // Don't fail the request if webhook setting fails, just log it
    }

    res.status(200).json({
      success: true,
      data: newBot,
      message: 'Bot updated successfully'
    });
  } catch (error) {
    next(error);
  }
};