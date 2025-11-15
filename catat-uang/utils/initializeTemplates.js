const MessageTemplate = require('../models/MessageTemplate');

// Default templates based on the requirements
const defaultTemplates = [
  {
    name: 'otp_login',
    content: 'Your OTP code is: {{otp}}. It will expire in 10 minutes.'
  },
  {
    name: 'payment_request',
    content: 'Please complete your payment: {{payment_url}} (Amount: {{amount}})'
  },
  {
    name: 'payment_success',
    content: 'Payment successful! Your subscription is now active until {{expiry_date}}. Amount: {{amount}}'
  },
  {
    name: 'payment_expired',
    content: 'Your payment has expired. Please create a new invoice to complete your payment.'
  },
  {
    name: 'payment_reminder',
    content: 'Reminder: You have an unpaid invoice. Please complete your payment: {{payment_url}} (Order: {{order_id}}, Amount: {{amount}})'
  },
  {
    name: 'subscription_expiry_reminder',
    content: '⚠️ Your subscription will expire in {{days}} day(s) on {{expiry_date}}. Please renew your subscription to continue using the service.'
  },
  {
    name: 'subscription_expired',
    content: '⚠️ Your subscription has expired. Please renew your subscription to continue using the service.'
  },
  {
    name: 'invoice_expired',
    content: 'Your invoice #{{order_id}} has expired (Amount: {{amount}}). Please create a new invoice to complete your payment.'
  },
  {
    name: 'daily_report',
    content: '📊 Daily Report - {{date}}\\n\\nIncome: {{total_income}}\\nExpense: {{total_expense}}\\nBalance: {{balance}}\\n\\nTransactions ({{transaction_count}}):\\n{{transactions}}'
  },
  {
    name: 'daily_report_no_transaction',
    content: 'No transactions recorded today.'
  },
  {
    name: 'weekly_report',
    content: '📈 Weekly Report - {{start_date}} to {{end_date}}\\n\\nIncome: {{total_income}}\\nExpense: {{total_expense}}\\nBalance: {{balance}}\\n\\nTransactions ({{transaction_count}}):\\nBy Category:\\n{{category_breakdown}}'
  },
  {
    name: 'monthly_report',
    content: '📋 Monthly Report - {{start_date}} to {{end_date}}\\n\\nIncome: {{total_income}}\\nExpense: {{total_expense}}\\nBalance: {{balance}}\\n\\nTransactions ({{transaction_count}}):\\nBy Category:\\n{{category_breakdown}}'
  },
  {
    name: 'budget_warning',
    content: '⚠️ Budget warning for {{category}}! You have spent {{percentage}}% of your budget ({{current_amount}} of {{limit_amount}}).'
  },
  {
    name: 'budget_exceeded',
    content: '⚠️ Budget exceeded for {{category}}! You have spent {{current_amount}} out of {{limit_amount}}.'
  },
  {
    name: 'transaction_confirmation',
    content: '✅ Transaction added: {{type}} of {{amount}} - {{note}}'
  },
  {
    name: 'welcome_message',
    content: 'Welcome to CatatUang Bot! You can use the following commands:\\n\\n/in [amount] [description] - Record income\\n/out [amount] [description] - Record expense'
  },
  {
    name: 'help_message',
    content: 'Available commands:\\n\\n/in [amount] [description] - Record income\\n/out [amount] [description] - Record expense\\n/status - Check subscription status\\n/help - Show this help'
  }
];

const initializeTemplates = async () => {
  try {
    console.log('Initializing message templates...');

    for (const templateData of defaultTemplates) {
      const existingTemplate = await MessageTemplate.findOne({ name: templateData.name });
      
      if (!existingTemplate) {
        await MessageTemplate.create(templateData);
        console.log(`Created template: ${templateData.name}`);
      } else {
        console.log(`Template already exists: ${templateData.name}`);
      }
    }

    console.log('Message templates initialization completed!');
  } catch (error) {
    console.error('Error initializing message templates:', error.message);
  }
};

module.exports = initializeTemplates;