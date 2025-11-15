const Category = require('../models/Category');
const Transaction = require('../models/Transaction');
const ErrorResponse = require('../utils/ErrorResponse');

// @desc    Get user categories
// @route   GET /api/categories
// @access  Private
exports.getCategories = async (req, res, next) => {
  try {
    const categories = await Category.find({ user_id: req.user.id }).sort({ name: 1 });

    res.status(200).json({
      success: true,
      data: categories
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single category
// @route   GET /api/categories/:id
// @access  Private
exports.getCategory = async (req, res, next) => {
  try {
    const category = await Category.findOne({
      _id: req.params.id,
      user_id: req.user.id
    });

    if (!category) {
      return next(new ErrorResponse('Category not found', 404));
    }

    res.status(200).json({
      success: true,
      data: category
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create category
// @route   POST /api/categories
// @access  Private
exports.createCategory = async (req, res, next) => {
  try {
    const { name, type } = req.body;

    // Validate required fields
    if (!name || !type) {
      return next(new ErrorResponse('Please provide name and type', 400));
    }

    // Check if type is valid
    if (!['income', 'expense'].includes(type)) {
      return next(new ErrorResponse('Type must be either "income" or "expense"', 400));
    }

    // Create category
    const category = await Category.create({
      user_id: req.user.id,
      name,
      type
    });

    res.status(201).json({
      success: true,
      data: category
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update category
// @route   PUT /api/categories/:id
// @access  Private
exports.updateCategory = async (req, res, next) => {
  try {
    const { name, type } = req.body;

    const category = await Category.findOne({
      _id: req.params.id,
      user_id: req.user.id
    });

    if (!category) {
      return next(new ErrorResponse('Category not found', 404));
    }

    // Update fields if provided
    if (name) category.name = name;
    if (type) {
      if (!['income', 'expense'].includes(type)) {
        return next(new ErrorResponse('Type must be either "income" or "expense"', 400));
      }
      category.type = type;
    }

    await category.save();

    res.status(200).json({
      success: true,
      data: category
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete category
// @route   DELETE /api/categories/:id
// @access  Private
exports.deleteCategory = async (req, res, next) => {
  try {
    const category = await Category.findOne({
      _id: req.params.id,
      user_id: req.user.id
    });

    if (!category) {
      return next(new ErrorResponse('Category not found', 404));
    }

    // Check if there are transactions using this category
    const transactionCount = await Transaction.countDocuments({
      category_id: category._id
    });

    if (transactionCount > 0) {
      return next(new ErrorResponse('Cannot delete category with existing transactions', 400));
    }

    await category.remove();

    res.status(200).json({
      success: true,
      data: {}
    });
  } catch (error) {
    next(error);
  }
};