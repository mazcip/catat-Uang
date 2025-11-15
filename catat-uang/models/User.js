const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  email: {
    type: String,
    required: true,
    unique: true
  },
  telegram_username: {
    type: String,
    required: false
  },
  chat_id: {
    type: String,
    required: false
  },
  subscription_status: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'inactive'
  },
  subscription_end: {
    type: Date,
    required: false
  },
  otp: {
    type: String,
    required: false
  },
  otp_expires: {
    type: Date,
    required: false
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('User', userSchema);