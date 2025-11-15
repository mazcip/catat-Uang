const User = require('../models/User');
const Bot = require('../models/Bot');
const { processTelegramTransaction } = require('./transactionController');
const { sendTelegramMessage } = require('../services/telegramService');
const MessageTemplate = require('../models/MessageTemplate');
const ErrorResponse = require('../utils/ErrorResponse');

// @desc    Process Telegram webhook
// @route   POST /bot/webhook
// @access  Public
exports.processTelegramWebhook = async (req, res) => {
  try {
    const { message, callback_query } = req.body;

    if (message) {
      await handleIncomingMessage(message);
    } else if (callback_query) {
      await handleCallbackQuery(callback_query);
    }

    // Always respond with 200 OK to acknowledge receipt
    res.status(200).json({ success: true });
  } catch (error) {
    console.error('Error processing telegram webhook:', error);
    res.status(500).json({ success: false, error: error.message });
  }
};

// Get active bot token
const getActiveBotToken = async () => {
  const activeBot = await Bot.findOne({ active: true });
  return activeBot ? activeBot.bot_token : process.env.TELEGRAM_BOT_TOKEN;
};

// Handle incoming messages
const handleIncomingMessage = async (message) => {
  try {
    const { text, from, chat } = message;
    const chatId = chat.id;
    const userId = from.id;
    const username = from.username;

    // Get active bot token
    const botToken = await getActiveBotToken();

    // Find user by chat_id
    let user = await User.findOne({ chat_id: chatId.toString() });

    if (!user) {
      // If no user found with this chat_id, check if it's a start command with token
      if (text && text.startsWith('/start ')) {
        const token = text.split(' ')[1];
        // This would be handled in a real app to connect user account
        const welcomeMessage = 'Welcome! You need to register through the web app first before using the bot.';
        await sendTelegramMessage(chatId, welcomeMessage, botToken);
        return;
      }

      // If not a start command, inform user to connect first
      const connectionMessage = 'Please connect your account through the web app first.';
      await sendTelegramMessage(chatId, connectionMessage, botToken);
      return;
    }

    // Process different commands
    if (text === '/start') {
      // Send welcome message
      let welcomeMessage = `Welcome to CatatUang Bot! You can use the following commands:\n\n/in [amount] [description] - Record income\n/out [amount] [description] - Record expense`;
      const template = await MessageTemplate.findOne({ name: 'welcome_message' });
      if (template) {
        welcomeMessage = template.content;
      }

      await sendTelegramMessage(chatId, welcomeMessage, botToken);
    } else if (text.startsWith('/in ') || text.startsWith('/out ')) {
      // Process transaction command
      const processed = await processTelegramTransaction(chatId, text, user, botToken);
      if (!processed) {
        const helpMessage = `Please use format:\n/in [amount] [description] - Record income\n/out [amount] [description] - Record expense`;
        await sendTelegramMessage(chatId, helpMessage, botToken);
      }
    } else if (text === '/help') {
      // Send help message
      let helpMessage = `Available commands:\n\n/in [amount] [description] - Record income\n/out [amount] [description] - Record expense\n/status - Check subscription status\n/help - Show this help`;
      const template = await MessageTemplate.findOne({ name: 'help_message' });
      if (template) {
        helpMessage = template.content;
      }

      await sendTelegramMessage(chatId, helpMessage, botToken);
    } else if (text === '/status') {
      // Send subscription status
      const statusMessage = `Subscription Status: ${user.subscription_status}\nExpiry Date: ${user.subscription_end ? user.subscription_end.toISOString().split('T')[0] : 'N/A'}`;
      await sendTelegramMessage(chatId, statusMessage, botToken);
    } else {
      // Default response for unrecognized commands
      const defaultMessage = 'Unrecognized command. Send /help for available commands.';
      await sendTelegramMessage(chatId, defaultMessage, botToken);
    }
  } catch (error) {
    console.error('Error handling incoming message:', error);
    // Try to send error message to user, but don't let this fail the webhook
    try {
      const botToken = await getActiveBotToken();
      await sendTelegramMessage(chatId, 'An error occurred processing your request.', botToken);
    } catch (sendError) {
      console.error('Error sending error message to user:', sendError);
    }
  }
};

// Handle callback queries (for inline keyboards)
const handleCallbackQuery = async (callbackQuery) => {
  try {
    const { id: queryId, data, message } = callbackQuery;
    const chatId = message.chat.id;
    
    // Answer the callback query
    // In a real implementation, you would interact with Telegram API to answer callback
    console.log(`Callback query received: ${data}`);
  } catch (error) {
    console.error('Error handling callback query:', error);
  }
};

// Additional function to handle bot connection
exports.handleBotConnection = async (req, res) => {
  try {
    const { token } = req.params;
    const { chat_id, user_id } = req.body;

    // In a real app, you would verify the token and link user to chat_id
    // This is just a simplified version
    const user = await User.findById(user_id);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    user.chat_id = chat_id;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Telegram bot connected successfully'
    });
  } catch (error) {
    console.error('Error handling bot connection:', error);
    res.status(500).json({ success: false, error: error.message });
  }
};