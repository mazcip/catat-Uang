const Transaction = require('../models/Transaction');
const Category = require('../models/Category');
const User = require('../models/User');
const Budget = require('../models/Budget');
const ActivityLog = require('../models/ActivityLog');
const MessageTemplate = require('../models/MessageTemplate');
const { sendTelegramMessage } = require('../services/telegramService');
const ErrorResponse = require('../utils/ErrorResponse');

// @desc    Add transaction
// @route   POST /api/transactions
// @access  Private
exports.addTransaction = async (req, res, next) => {
  try {
    const { type, amount, note, category_id, date } = req.body;
    
    // Validate required fields
    if (!type || !amount || !category_id) {
      return next(new ErrorResponse('Please provide type, amount, and category_id', 400));
    }

    // Check if user has active subscription
    const user = await User.findById(req.user.id);
    if (user.subscription_status !== 'active') {
      return next(new ErrorResponse('Active subscription required to add transactions', 400));
    }

    // Create transaction
    const transaction = await Transaction.create({
      user_id: req.user.id,
      type,
      amount: parseInt(amount),
      note,
      category_id,
      date: date || new Date()
    });

    // Log activity
    await ActivityLog.create({
      user_id: req.user.id,
      action: 'create_transaction',
      new_value: JSON.stringify(transaction)
    });

    res.status(201).json({
      success: true,
      data: transaction
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get user transactions
// @route   GET /api/transactions
// @access  Private
exports.getTransactions = async (req, res, next) => {
  try {
    const transactions = await Transaction.find({ user_id: req.user.id })
      .populate('category_id', 'name type')
      .sort({ date: -1, createdAt: -1 });

    res.status(200).json({
      success: true,
      data: transactions
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single transaction
// @route   GET /api/transactions/:id
// @access  Private
exports.getTransaction = async (req, res, next) => {
  try {
    const transaction = await Transaction.findOne({
      _id: req.params.id,
      user_id: req.user.id
    }).populate('category_id', 'name type');

    if (!transaction) {
      return next(new ErrorResponse('Transaction not found', 404));
    }

    res.status(200).json({
      success: true,
      data: transaction
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update transaction
// @route   PUT /api/transactions/:id
// @access  Private
exports.updateTransaction = async (req, res, next) => {
  try {
    const { amount, note, category_id, date } = req.body;

    const transaction = await Transaction.findOne({
      _id: req.params.id,
      user_id: req.user.id
    });

    if (!transaction) {
      return next(new ErrorResponse('Transaction not found', 404));
    }

    // Store old values for activity log
    const oldValues = {
      amount: transaction.amount,
      note: transaction.note,
      category_id: transaction.category_id,
      date: transaction.date
    };

    // Update transaction
    transaction.amount = amount || transaction.amount;
    transaction.note = note || transaction.note;
    transaction.category_id = category_id || transaction.category_id;
    transaction.date = date || transaction.date;

    await transaction.save();

    // Log activity
    await ActivityLog.create({
      user_id: req.user.id,
      action: 'update_transaction',
      old_value: JSON.stringify(oldValues),
      new_value: JSON.stringify(transaction)
    });

    res.status(200).json({
      success: true,
      data: transaction
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete transaction
// @route   DELETE /api/transactions/:id
// @access  Private
exports.deleteTransaction = async (req, res, next) => {
  try {
    const transaction = await Transaction.findOne({
      _id: req.params.id,
      user_id: req.user.id
    });

    if (!transaction) {
      return next(new ErrorResponse('Transaction not found', 404));
    }

    // Log activity
    await ActivityLog.create({
      user_id: req.user.id,
      action: 'delete_transaction',
      old_value: JSON.stringify(transaction)
    });

    await transaction.remove();

    res.status(200).json({
      success: true,
      data: {}
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Process Telegram command for transaction
// @route   POST /bot/webhook (handled in telegram routes)
// @access  Private
exports.processTelegramTransaction = async (chatId, text, user, botToken) => {
  try {
    // Check subscription status
    if (user.subscription_status !== 'active') {
      const subscriptionMessage = 'Your subscription is not active. Please renew your subscription to add transactions.';
      await sendTelegramMessage(chatId, subscriptionMessage, botToken);
      return;
    }

    // Parse command - expect format: /in 20000 bonus or /out 50000 makan siang
    const command = text.trim();
    let type, amountStr, note;

    if (command.startsWith('/in ')) {
      const parts = command.substring(4).split(' ');
      amountStr = parts[0];
      note = parts.slice(1).join(' ') || 'Pemasukan';
      type = 'in';
    } else if (command.startsWith('/out ')) {
      const parts = command.substring(5).split(' ');
      amountStr = parts[0];
      note = parts.slice(1).join(' ') || 'Pengeluaran';
      type = 'out';
    } else {
      // Not a transaction command
      return false;
    }

    // Validate and parse amount
    const amount = parseInt(amountStr);
    if (isNaN(amount) || amount <= 0) {
      const errorMessage = 'Invalid amount. Please use format: /in 20000 description or /out 50000 description';
      await sendTelegramMessage(chatId, errorMessage, botToken);
      return;
    }

    // Find or create default category
    let category;
    if (type === 'in') {
      category = await Category.findOne({
        user_id: user._id,
        name: 'Umum',
        type: 'income'
      });

      if (!category) {
        category = await Category.create({
          user_id: user._id,
          name: 'Umum',
          type: 'income'
        });
      }
    } else {
      category = await Category.findOne({
        user_id: user._id,
        name: 'Umum',
        type: 'expense'
      });

      if (!category) {
        category = await Category.create({
          user_id: user._id,
          name: 'Umum',
          type: 'expense'
        });
      }
    }

    // Create transaction
    const transaction = await Transaction.create({
      user_id: user._id,
      type,
      amount,
      note,
      category_id: category._id
    });

    // Check budget if it's an expense
    if (type === 'out') {
      await checkBudgetForExpense(user._id, category._id, amount, botToken);
    }

    // Send confirmation message using template
    let confirmationMessage = `Transaction added: ${type === 'in' ? 'Income' : 'Expense'} of Rp ${amount.toLocaleString()} - ${note}`;
    const template = await MessageTemplate.findOne({ name: 'transaction_confirmation' });
    if (template) {
      confirmationMessage = template.content
        .replace('{{type}}', type === 'in' ? 'Income' : 'Expense')
        .replace('{{amount}}', `Rp ${amount.toLocaleString()}`)
        .replace('{{note}}', note);
    }

    await sendTelegramMessage(chatId, confirmationMessage, botToken);

    return true;
  } catch (error) {
    console.error('Error processing telegram transaction:', error);

    // Send error message to user
    try {
      await sendTelegramMessage(chatId, 'Error processing your transaction. Please try again.', botToken);
    } catch (sendError) {
      console.error('Error sending error message to user:', sendError);
    }
  }
};

// Helper function to check budget
const checkBudgetForExpense = async (userId, categoryId, expenseAmount, botToken) => {
  try {
    // Find active budget for this category
    const budget = await Budget.findOne({
      user_id: userId,
      category_id: categoryId
    });

    if (!budget) {
      return; // No budget set for this category
    }

    // Calculate total expenses for this category in the current period
    let startDate = new Date();
    if (budget.period === 'monthly') {
      startDate.setDate(1); // Start of month
    } else if (budget.period === 'weekly') {
      const dayOfWeek = startDate.getDay();
      startDate.setDate(startDate.getDate() - dayOfWeek); // Start of week (Sunday)
    }

    const totalExpenses = await Transaction.aggregate([
      {
        $match: {
          user_id: userId,
          category_id: categoryId,
          type: 'out',
          date: { $gte: startDate },
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: "$amount" }
        }
      }
    ]);

    const currentTotal = totalExpenses[0]?.total || 0;
    const newTotal = currentTotal + expenseAmount;

    // Calculate percentage of budget used
    const percentageUsed = (newTotal / budget.limit_amount) * 100;

    // Check if budget is exceeded or near limit
    if (newTotal > budget.limit_amount) {
      // Budget exceeded
      const user = await User.findById(userId);
      if (user && user.chat_id) {
        let budgetExceededMessage = `⚠️ Budget exceeded for category! You have spent Rp ${newTotal.toLocaleString()} out of Rp ${budget.limit_amount.toLocaleString()}.`;
        const template = await MessageTemplate.findOne({ name: 'budget_exceeded' });
        if (template) {
          budgetExceededMessage = template.content
            .replace('{{category}}', 'this category')
            .replace('{{current_amount}}', `Rp ${newTotal.toLocaleString()}`)
            .replace('{{limit_amount}}', `Rp ${budget.limit_amount.toLocaleString()}`);
        }

        await sendTelegramMessage(user.chat_id, budgetExceededMessage, botToken);
      }
    } else if (percentageUsed >= 80) {
      // Budget approaching limit
      const user = await User.findById(userId);
      if (user && user.chat_id) {
        let budgetWarningMessage = `⚠️ Budget warning! You have spent ${percentageUsed.toFixed(1)}% of your budget for this category.`;
        const template = await MessageTemplate.findOne({ name: 'budget_warning' });
        if (template) {
          budgetWarningMessage = template.content
            .replace('{{category}}', 'this category')
            .replace('{{percentage}}', percentageUsed.toFixed(1))
            .replace('{{current_amount}}', `Rp ${newTotal.toLocaleString()}`)
            .replace('{{limit_amount}}', `Rp ${budget.limit_amount.toLocaleString()}`);
        }

        await sendTelegramMessage(user.chat_id, budgetWarningMessage, botToken);
      }
    }
  } catch (error) {
    console.error('Error checking budget:', error);
  }
};