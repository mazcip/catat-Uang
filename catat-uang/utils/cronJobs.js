const cron = require('node-cron');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const { sendTelegramMessage } = require('../services/telegramService');
const MessageTemplate = require('../models/MessageTemplate');
const { checkBudgetAlerts } = require('../controllers/budgetController');

// Function to send daily report
const sendDailyReport = async () => {
  try {
    console.log('Running daily report cron job...');
    
    // Get active users
    const users = await User.find({ 
      subscription_status: 'active',
      chat_id: { $exists: true, $ne: null }
    });
    
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));
    
    for (const user of users) {
      try {
        // Get transactions for today
        const dailyTransactions = await Transaction.find({
          user_id: user._id,
          date: { $gte: startOfDay, $lte: endOfDay }
        }).populate('category_id', 'name type');
        
        if (dailyTransactions.length === 0) {
          // No transactions today
          let noTransactionMessage = 'No transactions recorded today.';
          const template = await MessageTemplate.findOne({ name: 'daily_report_no_transaction' });
          if (template) {
            noTransactionMessage = template.content;
          }
          
          await sendTelegramMessage(user.chat_id, noTransactionMessage);
          continue;
        }
        
        // Calculate daily summary
        let totalIncome = 0;
        let totalExpense = 0;
        
        dailyTransactions.forEach(transaction => {
          if (transaction.type === 'in') {
            totalIncome += transaction.amount;
          } else {
            totalExpense += transaction.amount;
          }
        });
        
        // Format the report
        let dailyReport = `📊 Daily Report - ${new Date().toLocaleDateString()}\n\n`;
        dailyReport += `Income: Rp ${totalIncome.toLocaleString()}\n`;
        dailyReport += `Expense: Rp ${totalExpense.toLocaleString()}\n`;
        dailyReport += `Balance: Rp ${(totalIncome - totalExpense).toLocaleString()}\n\n`;
        dailyReport += `Transactions (${dailyTransactions.length}):\n`;
        
        dailyTransactions.forEach(transaction => {
          dailyReport += `- ${transaction.type === 'in' ? '📥' : '📤'} ${transaction.note || 'N/A'}: Rp ${transaction.amount.toLocaleString()} (${transaction.category_id.name})\n`;
        });
        
        // Use template if available
        const template = await MessageTemplate.findOne({ name: 'daily_report' });
        if (template) {
          dailyReport = template.content
            .replace('{{date}}', new Date().toLocaleDateString())
            .replace('{{total_income}}', `Rp ${totalIncome.toLocaleString()}`)
            .replace('{{total_expense}}', `Rp ${totalExpense.toLocaleString()}`)
            .replace('{{balance}}', `Rp ${(totalIncome - totalExpense).toLocaleString()}`)
            .replace('{{transaction_count}}', dailyTransactions.length)
            .replace('{{transactions}}', dailyTransactions.map(t => 
              `- ${t.type === 'in' ? '📥' : '📤'} ${t.note || 'N/A'}: Rp ${t.amount.toLocaleString()} (${t.category_id.name})`
            ).join('\n'));
        }
        
        await sendTelegramMessage(user.chat_id, dailyReport);
      } catch (error) {
        console.error(`Error sending daily report to user ${user._id}:`, error.message);
      }
    }
  } catch (error) {
    console.error('Error in daily report cron job:', error.message);
  }
};

// Function to send weekly report
const sendWeeklyReport = async () => {
  try {
    console.log('Running weekly report cron job...');
    
    // Get active users
    const users = await User.find({ 
      subscription_status: 'active',
      chat_id: { $exists: true, $ne: null }
    });
    
    // Calculate this week (Sunday to Saturday)
    const today = new Date();
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay()); // Get Sunday
    startOfWeek.setHours(0, 0, 0, 0);
    
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);
    
    for (const user of users) {
      try {
        // Get transactions for this week
        const weeklyTransactions = await Transaction.find({
          user_id: user._id,
          date: { $gte: startOfWeek, $lte: endOfWeek }
        }).populate('category_id', 'name type');
        
        if (weeklyTransactions.length === 0) {
          // No transactions this week
          await sendTelegramMessage(user.chat_id, 'No transactions recorded this week.');
          continue;
        }
        
        // Calculate weekly summary
        let totalIncome = 0;
        let totalExpense = 0;
        const categoryBreakdown = {};
        
        weeklyTransactions.forEach(transaction => {
          if (transaction.type === 'in') {
            totalIncome += transaction.amount;
          } else {
            totalExpense += transaction.amount;
          }
          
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
        
        // Format the report
        let weeklyReport = `📈 Weekly Report - ${startOfWeek.toLocaleDateString()} to ${endOfWeek.toLocaleDateString()}\n\n`;
        weeklyReport += `Income: Rp ${totalIncome.toLocaleString()}\n`;
        weeklyReport += `Expense: Rp ${totalExpense.toLocaleString()}\n`;
        weeklyReport += `Balance: Rp ${(totalIncome - totalExpense).toLocaleString()}\n\n`;
        weeklyReport += `Transactions (${weeklyTransactions.length}):\n`;
        
        // Category breakdown
        weeklyReport += `\nBy Category:\n`;
        for (const [cat, amounts] of Object.entries(categoryBreakdown)) {
          if (amounts.income > 0) {
            weeklyReport += `  ${cat}: Income Rp ${amounts.income.toLocaleString()}\n`;
          }
          if (amounts.expense > 0) {
            weeklyReport += `  ${cat}: Expense Rp ${amounts.expense.toLocaleString()}\n`;
          }
        }
        
        // Use template if available
        const template = await MessageTemplate.findOne({ name: 'weekly_report' });
        if (template) {
          weeklyReport = template.content
            .replace('{{start_date}}', startOfWeek.toLocaleDateString())
            .replace('{{end_date}}', endOfWeek.toLocaleDateString())
            .replace('{{total_income}}', `Rp ${totalIncome.toLocaleString()}`)
            .replace('{{total_expense}}', `Rp ${totalExpense.toLocaleString()}`)
            .replace('{{balance}}', `Rp ${(totalIncome - totalExpense).toLocaleString()}`)
            .replace('{{transaction_count}}', weeklyTransactions.length)
            .replace('{{category_breakdown}}', Object.entries(categoryBreakdown).map(([cat, amounts]) => {
              let breakdown = `  ${cat}: `;
              if (amounts.income > 0) breakdown += `Income Rp ${amounts.income.toLocaleString()} `;
              if (amounts.expense > 0) breakdown += `Expense Rp ${amounts.expense.toLocaleString()}`;
              return breakdown;
            }).join('\n'));
        }
        
        await sendTelegramMessage(user.chat_id, weeklyReport);
      } catch (error) {
        console.error(`Error sending weekly report to user ${user._id}:`, error.message);
      }
    }
  } catch (error) {
    console.error('Error in weekly report cron job:', error.message);
  }
};

// Function to send monthly report
const sendMonthlyReport = async () => {
  try {
    console.log('Running monthly report cron job...');
    
    // Get active users
    const users = await User.find({ 
      subscription_status: 'active',
      chat_id: { $exists: true, $ne: null }
    });
    
    // Calculate this month
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);
    
    const endOfMonth = new Date();
    endOfMonth.setMonth(endOfMonth.getMonth() + 1);
    endOfMonth.setDate(0);
    endOfMonth.setHours(23, 59, 59, 999);
    
    for (const user of users) {
      try {
        // Get transactions for this month
        const monthlyTransactions = await Transaction.find({
          user_id: user._id,
          date: { $gte: startOfMonth, $lte: endOfMonth }
        }).populate('category_id', 'name type');
        
        if (monthlyTransactions.length === 0) {
          // No transactions this month
          await sendTelegramMessage(user.chat_id, 'No transactions recorded this month.');
          continue;
        }
        
        // Calculate monthly summary
        let totalIncome = 0;
        let totalExpense = 0;
        const categoryBreakdown = {};
        
        monthlyTransactions.forEach(transaction => {
          if (transaction.type === 'in') {
            totalIncome += transaction.amount;
          } else {
            totalExpense += transaction.amount;
          }
          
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
        
        // Format the report
        let monthlyReport = `📋 Monthly Report - ${startOfMonth.toLocaleDateString()} to ${endOfMonth.toLocaleDateString()}\n\n`;
        monthlyReport += `Income: Rp ${totalIncome.toLocaleString()}\n`;
        monthlyReport += `Expense: Rp ${totalExpense.toLocaleString()}\n`;
        monthlyReport += `Balance: Rp ${(totalIncome - totalExpense).toLocaleString()}\n\n`;
        monthlyReport += `Transactions (${monthlyTransactions.length}):\n`;
        
        // Category breakdown
        monthlyReport += `\nBy Category:\n`;
        for (const [cat, amounts] of Object.entries(categoryBreakdown)) {
          if (amounts.income > 0) {
            monthlyReport += `  ${cat}: Income Rp ${amounts.income.toLocaleString()}\n`;
          }
          if (amounts.expense > 0) {
            monthlyReport += `  ${cat}: Expense Rp ${amounts.expense.toLocaleString()}\n`;
          }
        }
        
        // Use template if available
        const template = await MessageTemplate.findOne({ name: 'monthly_report' });
        if (template) {
          monthlyReport = template.content
            .replace('{{start_date}}', startOfMonth.toLocaleDateString())
            .replace('{{end_date}}', endOfMonth.toLocaleDateString())
            .replace('{{total_income}}', `Rp ${totalIncome.toLocaleString()}`)
            .replace('{{total_expense}}', `Rp ${totalExpense.toLocaleString()}`)
            .replace('{{balance}}', `Rp ${(totalIncome - totalExpense).toLocaleString()}`)
            .replace('{{transaction_count}}', monthlyTransactions.length)
            .replace('{{category_breakdown}}', Object.entries(categoryBreakdown).map(([cat, amounts]) => {
              let breakdown = `  ${cat}: `;
              if (amounts.income > 0) breakdown += `Income Rp ${amounts.income.toLocaleString()} `;
              if (amounts.expense > 0) breakdown += `Expense Rp ${amounts.expense.toLocaleString()}`;
              return breakdown;
            }).join('\n'));
        }
        
        await sendTelegramMessage(user.chat_id, monthlyReport);
      } catch (error) {
        console.error(`Error sending monthly report to user ${user._id}:`, error.message);
      }
    }
  } catch (error) {
    console.error('Error in monthly report cron job:', error.message);
  }
};

// Function to check subscription expiration and send reminders
const checkSubscriptionExpiry = async () => {
  try {
    console.log('Running subscription expiry check cron job...');
    
    const users = await User.find({ 
      subscription_status: 'active',
      subscription_end: { $exists: true },
      chat_id: { $exists: true, $ne: null }
    });
    
    const today = new Date();
    
    for (const user of users) {
      const daysToExpiry = Math.ceil((user.subscription_end - today) / (1000 * 60 * 60 * 24));
      
      // Send reminders at 7, 3, and 1 day before expiry
      if ([7, 3, 1].includes(daysToExpiry)) {
        try {
          let expiryMessage = `⚠️ Your subscription will expire in ${daysToExpiry} day(s) on ${user.subscription_end.toLocaleDateString()}. Please renew your subscription to continue using the service.`;
          const template = await MessageTemplate.findOne({ name: 'subscription_expiry_reminder' });
          if (template) {
            expiryMessage = template.content
              .replace('{{days}}', daysToExpiry)
              .replace('{{expiry_date}}', user.subscription_end.toLocaleDateString());
          }
          
          await sendTelegramMessage(user.chat_id, expiryMessage);
        } catch (error) {
          console.error(`Error sending expiry reminder to user ${user._id}:`, error.message);
        }
      }
      
      // Check if subscription has expired
      if (user.subscription_end < today) {
        try {
          // Update user subscription status
          user.subscription_status = 'inactive';
          await user.save();
          
          let expiredMessage = '⚠️ Your subscription has expired. Please renew your subscription to continue using the service.';
          const template = await MessageTemplate.findOne({ name: 'subscription_expired' });
          if (template) {
            expiredMessage = template.content;
          }
          
          await sendTelegramMessage(user.chat_id, expiredMessage);
        } catch (error) {
          console.error(`Error handling expired subscription for user ${user._id}:`, error.message);
        }
      }
    }
  } catch (error) {
    console.error('Error in subscription expiry check cron job:', error.message);
  }
};

// Function to check invoice expiration
const checkInvoiceExpiry = async () => {
  try {
    console.log('Running invoice expiry check cron job...');
    
    const { default: mongoose } = await import('mongoose');
    const Invoice = mongoose.model('Invoice') || require('../models/Invoice');
    
    // Find pending invoices that have expired
    const expiredInvoices = await Invoice.find({
      status: 'pending',
      expiry_time: { $lt: new Date() }
    });
    
    for (const invoice of expiredInvoices) {
      try {
        // Update invoice status
        invoice.status = 'expired';
        await invoice.save();
        
        // Notify user
        const user = await User.findById(invoice.user_id);
        if (user && user.chat_id) {
          let expiryMessage = `Your invoice #${invoice.order_id} has expired. Please create a new invoice to complete your payment.`;
          const template = await MessageTemplate.findOne({ name: 'invoice_expired' });
          if (template) {
            expiryMessage = template.content
              .replace('{{order_id}}', invoice.order_id)
              .replace('{{amount}}', `Rp ${invoice.amount.toLocaleString()}`);
          }
          
          await sendTelegramMessage(user.chat_id, expiryMessage);
        }
      } catch (error) {
        console.error(`Error handling expired invoice ${invoice._id}:`, error.message);
      }
    }
  } catch (error) {
    console.error('Error in invoice expiry check cron job:', error.message);
  }
};

// Function to send payment reminders for pending invoices
const sendPaymentReminders = async () => {
  try {
    console.log('Running payment reminder cron job...');
    
    const Invoice = require('../models/Invoice');
    const { sendTelegramMessage } = require('../services/telegramService');
    
    // Find pending invoices created more than 3 hours ago
    const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000);
    const pendingInvoices = await Invoice.find({
      status: 'pending',
      createdAt: { $lt: threeHoursAgo }
    });
    
    for (const invoice of pendingInvoices) {
      try {
        const user = await User.findById(invoice.user_id);
        if (user && user.chat_id) {
          let reminderMessage = ` reminder: You have an unpaid invoice. Please complete your payment: ${invoice.payment_url}`;
          const template = await MessageTemplate.findOne({ name: 'payment_reminder' });
          if (template) {
            reminderMessage = template.content
              .replace('{{payment_url}}', invoice.payment_url)
              .replace('{{order_id}}', invoice.order_id)
              .replace('{{amount}}', `Rp ${invoice.amount.toLocaleString()}`);
          }
          
          await sendTelegramMessage(user.chat_id, reminderMessage);
        }
      } catch (error) {
        console.error(`Error sending payment reminder for invoice ${invoice._id}:`, error.message);
      }
    }
  } catch (error) {
    console.error('Error in payment reminder cron job:', error.message);
  }
};

// Function to check budgets and send alerts
const checkBudgetAlertsCron = async () => {
  try {
    console.log('Running budget alerts cron job...');
    
    const users = await User.find({ 
      subscription_status: 'active',
      chat_id: { $exists: true, $ne: null }
    });
    
    for (const user of users) {
      try {
        // Check budget alerts for this user
        const alerts = await checkBudgetAlerts({ user: { id: user._id } });
        
        for (const alert of alerts) {
          if (alert.status === 'exceeded') {
            let budgetExceededMessage = `⚠️ Budget exceeded for ${alert.categoryName}! You have spent Rp ${alert.spent.toLocaleString()} out of Rp ${alert.limit.toLocaleString()}.`;
            const template = await MessageTemplate.findOne({ name: 'budget_exceeded' });
            if (template) {
              budgetExceededMessage = template.content
                .replace('{{category}}', alert.categoryName)
                .replace('{{current_amount}}', `Rp ${alert.spent.toLocaleString()}`)
                .replace('{{limit_amount}}', `Rp ${alert.limit.toLocaleString()}`);
            }
            
            await sendTelegramMessage(user.chat_id, budgetExceededMessage);
          } else if (alert.status === 'approaching') {
            let budgetWarningMessage = `⚠️ Budget warning for ${alert.categoryName}! You have spent ${alert.percentage}% of your budget (Rp ${alert.spent.toLocaleString()} of Rp ${alert.limit.toLocaleString()}).`;
            const template = await MessageTemplate.findOne({ name: 'budget_warning' });
            if (template) {
              budgetWarningMessage = template.content
                .replace('{{category}}', alert.categoryName)
                .replace('{{percentage}}', alert.percentage)
                .replace('{{current_amount}}', `Rp ${alert.spent.toLocaleString()}`)
                .replace('{{limit_amount}}', `Rp ${alert.limit.toLocaleString()}`);
            }
            
            await sendTelegramMessage(user.chat_id, budgetWarningMessage);
          }
        }
      } catch (error) {
        console.error(`Error checking budget alerts for user ${user._id}:`, error.message);
      }
    }
  } catch (error) {
    console.error('Error in budget alerts cron job:', error.message);
  }
};

// Schedule cron jobs
const scheduleCronJobs = () => {
  console.log('Scheduling cron jobs...');
  
  // Daily report at 23:30 (11:30 PM)
  cron.schedule('30 23 * * *', sendDailyReport);
  
  // Weekly report every Monday morning at 8 AM
  cron.schedule('0 8 * * 1', sendWeeklyReport);
  
  // Monthly report on the first day of each month at 9 AM
  cron.schedule('0 9 1 * *', sendMonthlyReport);
  
  // Check subscription expiry every hour
  cron.schedule('0 * * * *', checkSubscriptionExpiry);
  
  // Check invoice expiry every 15 minutes
  cron.schedule('*/15 * * * *', checkInvoiceExpiry);
  
  // Send payment reminders every hour
  cron.schedule('0 * * * *', sendPaymentReminders);
  
  // Check budget alerts daily at 10 AM
  cron.schedule('0 10 * * *', checkBudgetAlertsCron);
  
  console.log('Cron jobs scheduled successfully!');
};

module.exports = {
  scheduleCronJobs,
  sendDailyReport,
  sendWeeklyReport,
  sendMonthlyReport,
  checkSubscriptionExpiry,
  checkInvoiceExpiry,
  sendPaymentReminders,
  checkBudgetAlertsCron
};