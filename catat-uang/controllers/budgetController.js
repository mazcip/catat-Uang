const Budget = require('../models/Budget');
const Category = require('../models/Category');
const Transaction = require('../models/Transaction');
const ErrorResponse = require('../utils/ErrorResponse');

// @desc    Get user budgets
// @route   GET /api/budgets
// @access  Private
exports.getBudgets = async (req, res, next) => {
  try {
    const budgets = await Budget.find({ user_id: req.user.id })
      .populate('category_id', 'name type')
      .sort({ createdAt: -1 });

    // Add spending information to each budget
    const budgetsWithSpending = await Promise.all(
      budgets.map(async (budget) => {
        let startDate = new Date();
        if (budget.period === 'monthly') {
          startDate.setDate(1); // Start of month
        } else if (budget.period === 'weekly') {
          const dayOfWeek = startDate.getDay();
          startDate.setDate(startDate.getDate() - dayOfWeek); // Start of week (Sunday)
        }

        // Calculate total expenses for this category in the current period
        const totalSpent = await Transaction.aggregate([
          {
            $match: {
              user_id: req.user.id,
              category_id: budget.category_id._id,
              type: 'out', // Only expenses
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

        const spent = totalSpent[0]?.total || 0;
        const percentage = budget.limit_amount > 0 ? (spent / budget.limit_amount) * 100 : 0;

        return {
          ...budget._doc,
          spent,
          remaining: budget.limit_amount - spent,
          percentage_used: parseFloat(percentage.toFixed(2))
        };
      })
    );

    res.status(200).json({
      success: true,
      data: budgetsWithSpending
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single budget
// @route   GET /api/budgets/:id
// @access  Private
exports.getBudget = async (req, res, next) => {
  try {
    const budget = await Budget.findOne({
      _id: req.params.id,
      user_id: req.user.id
    }).populate('category_id', 'name type');

    if (!budget) {
      return next(new ErrorResponse('Budget not found', 404));
    }

    // Calculate spending for this budget's period
    let startDate = new Date();
    if (budget.period === 'monthly') {
      startDate.setDate(1); // Start of month
    } else if (budget.period === 'weekly') {
      const dayOfWeek = startDate.getDay();
      startDate.setDate(startDate.getDate() - dayOfWeek); // Start of week (Sunday)
    }

    // Calculate total expenses for this category in the current period
    const totalSpent = await Transaction.aggregate([
      {
        $match: {
          user_id: req.user.id,
          category_id: budget.category_id._id,
          type: 'out', // Only expenses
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

    const spent = totalSpent[0]?.total || 0;
    const percentage = budget.limit_amount > 0 ? (spent / budget.limit_amount) * 100 : 0;

    const budgetWithSpending = {
      ...budget._doc,
      spent,
      remaining: budget.limit_amount - spent,
      percentage_used: parseFloat(percentage.toFixed(2))
    };

    res.status(200).json({
      success: true,
      data: budgetWithSpending
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create budget
// @route   POST /api/budgets
// @access  Private
exports.createBudget = async (req, res, next) => {
  try {
    const { category_id, limit_amount, period } = req.body;

    // Validate required fields
    if (!category_id || !limit_amount || !period) {
      return next(new ErrorResponse('Please provide category_id, limit_amount, and period', 400));
    }

    // Check if category exists and belongs to user
    const category = await Category.findOne({
      _id: category_id,
      user_id: req.user.id
    });

    if (!category) {
      return next(new ErrorResponse('Category not found or does not belong to user', 404));
    }

    // Check if a budget already exists for this category and period
    const existingBudget = await Budget.findOne({
      user_id: req.user.id,
      category_id: category_id,
      period: period
    });

    if (existingBudget) {
      return next(new ErrorResponse('A budget already exists for this category and period', 400));
    }

    // Create budget
    const budget = await Budget.create({
      user_id: req.user.id,
      category_id: category_id,
      limit_amount: parseInt(limit_amount),
      period
    });

    res.status(201).json({
      success: true,
      data: budget
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update budget
// @route   PUT /api/budgets/:id
// @access  Private
exports.updateBudget = async (req, res, next) => {
  try {
    const { limit_amount, period } = req.body;

    const budget = await Budget.findOne({
      _id: req.params.id,
      user_id: req.user.id
    });

    if (!budget) {
      return next(new ErrorResponse('Budget not found', 404));
    }

    // Update fields if provided
    if (limit_amount) budget.limit_amount = parseInt(limit_amount);
    if (period) budget.period = period;

    await budget.save();

    res.status(200).json({
      success: true,
      data: budget
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete budget
// @route   DELETE /api/budgets/:id
// @access  Private
exports.deleteBudget = async (req, res, next) => {
  try {
    const budget = await Budget.findOne({
      _id: req.params.id,
      user_id: req.user.id
    });

    if (!budget) {
      return next(new ErrorResponse('Budget not found', 404));
    }

    await budget.remove();

    res.status(200).json({
      success: true,
      data: {}
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Check all budgets for user and send alerts if needed
// @route   POST /api/budgets/check-alerts
// @access  Private (or could be a cron job)
exports.checkBudgetAlerts = async (req, res, next) => {
  try {
    // For cron job or internal use, we'll need the user ID
    // This can be called with a specific user ID or for all users
    const userId = req.user ? req.user.id : req.body.userId;
    
    if (!userId) {
      return next(new ErrorResponse('User ID is required', 400));
    }

    // Get all budgets for the user
    const budgets = await Budget.find({ user_id: userId })
      .populate('category_id', 'name type');

    const results = [];

    for (const budget of budgets) {
      let startDate = new Date();
      if (budget.period === 'monthly') {
        startDate.setDate(1); // Start of month
      } else if (budget.period === 'weekly') {
        const dayOfWeek = startDate.getDay();
        startDate.setDate(startDate.getDate() - dayOfWeek); // Start of week (Sunday)
      }

      // Calculate total expenses for this category in the current period
      const totalSpent = await Transaction.aggregate([
        {
          $match: {
            user_id: userId,
            category_id: budget.category_id._id,
            type: 'out', // Only expenses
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

      const spent = totalSpent[0]?.total || 0;
      const percentage = budget.limit_amount > 0 ? (spent / budget.limit_amount) * 100 : 0;

      // Check for budget alerts
      if (spent > budget.limit_amount) {
        // Budget exceeded
        results.push({
          budgetId: budget._id,
          categoryId: budget.category_id._id,
          categoryName: budget.category_id.name,
          status: 'exceeded',
          spent,
          limit: budget.limit_amount,
          percentage: parseFloat(percentage.toFixed(2))
        });
      } else if (percentage >= 80) {
        // Budget approaching limit (80% or more)
        results.push({
          budgetId: budget._id,
          categoryId: budget.category_id._id,
          categoryName: budget.category_id.name,
          status: 'approaching',
          spent,
          limit: budget.limit_amount,
          percentage: parseFloat(percentage.toFixed(2))
        });
      } else {
        // Budget is within limits
        results.push({
          budgetId: budget._id,
          categoryId: budget.category_id._id,
          categoryName: budget.category_id.name,
          status: 'on_track',
          spent,
          limit: budget.limit_amount,
          percentage: parseFloat(percentage.toFixed(2))
        });
      }
    }

    if (req.user) {
      // If called by a user, return the results
      res.status(200).json({
        success: true,
        data: results
      });
    } else {
      // If called internally (like by a cron job), return results for processing
      return results;
    }
  } catch (error) {
    if (req.user) {
      next(error);
    } else {
      console.error('Error checking budget alerts:', error);
      return [];
    }
  }
};