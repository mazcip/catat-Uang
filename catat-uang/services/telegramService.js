const axios = require('axios');
require('dotenv').config();

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_API_BASE = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}`;

// Send message to user via Telegram
const sendTelegramMessage = async (chatId, message, token) => {
  try {
    const botToken = token || TELEGRAM_BOT_TOKEN;
    const apiUrl = `https://api.telegram.org/bot${botToken}`;

    const response = await axios.post(`${apiUrl}/sendMessage`, {
      chat_id: chatId,
      text: message,
      parse_mode: 'HTML'
    });

    return response.data;
  } catch (error) {
    console.error('Error sending Telegram message:', error.response?.data || error.message);
    throw error;
  }
};

// Get bot info
const getBotInfo = async (token) => {
  try {
    const botToken = token || TELEGRAM_BOT_TOKEN;
    const apiUrl = `https://api.telegram.org/bot${botToken}`;

    const response = await axios.get(`${apiUrl}/getMe`);
    return response.data;
  } catch (error) {
    console.error('Error getting bot info:', error.response?.data || error.message);
    throw error;
  }
};

// Set webhook
const setWebhook = async (webhookUrl, token) => {
  try {
    const botToken = token || TELEGRAM_BOT_TOKEN;
    const apiUrl = `https://api.telegram.org/bot${botToken}`;

    const response = await axios.post(`${apiUrl}/setWebhook`, {
      url: webhookUrl
    });

    return response.data;
  } catch (error) {
    console.error('Error setting webhook:', error.response?.data || error.message);
    throw error;
  }
};

// Delete webhook
const deleteWebhook = async () => {
  try {
    const response = await axios.post(`${TELEGRAM_API_BASE}/deleteWebhook`);
    return response.data;
  } catch (error) {
    console.error('Error deleting webhook:', error.response?.data || error.message);
    throw error;
  }
};

module.exports = {
  sendTelegramMessage,
  getBotInfo,
  setWebhook,
  deleteWebhook
};