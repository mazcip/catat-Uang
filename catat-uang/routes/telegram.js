const express = require('express');
const { processTelegramWebhook } = require('../controllers/telegramController');

const router = express.Router();

// Telegram bot webhook endpoint
router.post('/', processTelegramWebhook);

module.exports = router;