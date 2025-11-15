const mongoose = require('mongoose');

const botSchema = new mongoose.Schema({
  bot_token: {
    type: String,
    required: true
  },
  bot_username: {
    type: String,
    required: true
  },
  webhook_url: {
    type: String,
    required: true
  },
  active: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Bot', botSchema);