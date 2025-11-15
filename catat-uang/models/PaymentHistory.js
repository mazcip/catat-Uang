const mongoose = require('mongoose');

const paymentHistorySchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  invoice_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Invoice',
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  payment_method: {
    type: String,
    required: true
  },
  paid_at: {
    type: Date,
    required: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('PaymentHistory', paymentHistorySchema);