const Transaction = require('../models/Transaction');
const User = require('../models/User');
const Category = require('../models/Category');
const Invoice = require('../models/Invoice');
const Budget = require('../models/Budget');
const ErrorResponse = require('../utils/ErrorResponse');

// @desc    Get user dashboard data
// @route   GET /api/users/dashboard
// @access  Private
exports.getDashboardData = async (req, res, next) => {
  try {
    const userId = req.user.id;

    // Get user info
    const user = await User.findById(userId);

    // Get transactions for the current month
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const endOfMonth = new Date();
    endOfMonth.setMonth(endOfMonth.getMonth() + 1);
    endOfMonth.setDate(0);
    endOfMonth.setHours(23, 59, 59, 999);

    // Get transactions for the month
    const transactions = await Transaction.find({
      user_id: userId,
      date: { $gte: startOfMonth, $lte: endOfMonth }
    }).populate('category_id', 'name type');

    // Calculate summary
    let totalIncome = 0;
    let totalExpense = 0;
    
    transactions.forEach(transaction => {
      if (transaction.type === 'in') {
        totalIncome += transaction.amount;
      } else {
        totalExpense += transaction.amount;
      }
    });

    // Get category breakdown
    const categoryBreakdown = {};
    transactions.forEach(transaction => {
      const catName = transaction.category_id.name;
      if (!categoryBreakdown[catName]) {
        categoryBreakdown[catName] = { income: 0, expense: 0 };
      }
      
      if (transaction.type === 'in') {
        categoryBreakdown[catName].income += transaction.amount;
      } else {
        categoryBreakdown[catName].expense += transaction.amount;
      }
    });

    // Get recent transactions (last 10)
    const recentTransactions = await Transaction.find({ user_id: userId })
      .populate('category_id', 'name type')
      .sort({ date: -1, createdAt: -1 })
      .limit(10);

    // Get active budgets
    const activeBudgets = await Budget.find({ user_id: userId })
      .populate('category_id', 'name type');

    // Check if user has any unpaid invoices
    const pendingInvoices = await Invoice.find({
      user_id: userId,
      status: 'pending'
    });

    // Prepare dashboard data
    const dashboardData = {
      user: {
        name: user.name,
        email: user.email,
        subscription_status: user.subscription_status,
        subscription_end: user.subscription_end
      },
      summary: {
        totalIncome,
        totalExpense,
        balance: totalIncome - totalExpense
      },
      categoryBreakdown,
      recentTransactions,
      activeBudgets,
      pendingInvoices: pendingInvoices.length,
      monthlyReport: {
        startOfMonth: startOfMonth,
        endOfMonth: endOfMonth,
        transactionCount: transactions.length
      }
    };

    res.status(200).json({
      success: true,
      data: dashboardData
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get monthly report
// @route   GET /api/users/monthly-report
// @access  Private
exports.getMonthlyReport = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { month, year } = req.query; // Optional, defaults to current month

    let startOfMonth, endOfMonth;

    if (month && year) {
      // Convert to integers
      const monthInt = parseInt(month) - 1; // JS months are 0-indexed
      const yearInt = parseInt(year);
      
      startOfMonth = new Date(yearInt, monthInt, 1);
      endOfMonth = new Date(yearInt, monthInt + 1, 0);
    } else {
      // Default to current month
      startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      endOfMonth = new Date();
      endOfMonth.setMonth(endOfMonth.getMonth() + 1);
      endOfMonth.setDate(0);
      endOfMonth.setHours(23, 59, 59, 999);
    }

    const transactions = await Transaction.find({
      user_id: userId,
      date: { $gte: startOfMonth, $lte: endOfMonth }
    }).populate('category_id', 'name type');

    let totalIncome = 0;
    let totalExpense = 0;
    const incomeByCategory = {};
    const expenseByCategory = {};

    transactions.forEach(transaction => {
      const catName = transaction.category_id.name;

      if (transaction.type === 'in') {
        totalIncome += transaction.amount;
        incomeByCategory[catName] = (incomeByCategory[catName] || 0) + transaction.amount;
      } else {
        totalExpense += transaction.amount;
        expenseByCategory[catName] = (expenseByCategory[catName] || 0) + transaction.amount;
      }
    });

    const reportData = {
      month: startOfMonth.getMonth() + 1,
      year: startOfMonth.getFullYear(),
      summary: {
        totalIncome,
        totalExpense,
        balance: totalIncome - totalExpense
      },
      incomeByCategory,
      expenseByCategory,
      transactions,
      transactionCount: transactions.length
    };

    res.status(200).json({
      success: true,
      data: reportData
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get weekly report
// @route   GET /api/users/weekly-report
// @access  Private
exports.getWeeklyReport = async (req, res, next) => {
  try {
    const userId = req.user.id;

    // Calculate current week (Sunday to Saturday)
    const today = new Date();
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay()); // Get Sunday
    startOfWeek.setHours(0, 0, 0, 0);

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

    const transactions = await Transaction.find({
      user_id: userId,
      date: { $gte: startOfWeek, $lte: endOfWeek }
    }).populate('category_id', 'name type');

    let totalIncome = 0;
    let totalExpense = 0;
    const incomeByCategory = {};
    const expenseByCategory = {};

    transactions.forEach(transaction => {
      const catName = transaction.category_id.name;

      if (transaction.type === 'in') {
        totalIncome += transaction.amount;
        incomeByCategory[catName] = (incomeByCategory[catName] || 0) + transaction.amount;
      } else {
        totalExpense += transaction.amount;
        expenseByCategory[catName] = (expenseByCategory[catName] || 0) + transaction.amount;
      }
    });

    const reportData = {
      week: `Week of ${startOfWeek.toDateString()} to ${endOfWeek.toDateString()}`,
      summary: {
        totalIncome,
        totalExpense,
        balance: totalIncome - totalExpense
      },
      incomeByCategory,
      expenseByCategory,
      transactions,
      transactionCount: transactions.length
    };

    res.status(200).json({
      success: true,
      data: reportData
    });
  } catch (error) {
    next(error);
  }
};