const mongoose = require('mongoose');

const budgetSchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  category_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: true
  },
  limit_amount: {
    type: Number,
    required: true
  },
  period: {
    type: String,
    enum: ['monthly', 'weekly'],
    required: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Budget', budgetSchema);