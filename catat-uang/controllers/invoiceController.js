const Invoice = require('../models/Invoice');
const User = require('../models/User');
const PaymentHistory = require('../models/PaymentHistory');
const { createInvoice: createDuitkuInvoice, verifySignature } = require('../services/duitkuService');
const { sendTelegramMessage } = require('../services/telegramService');
const MessageTemplate = require('../models/MessageTemplate');
const ErrorResponse = require('../utils/ErrorResponse');

// @desc    Create new invoice
// @route   POST /api/invoices/create
// @access  Private
exports.createInvoice = async (req, res, next) => {
  try {
    const { user_id, amount } = req.body;
    
    // Get user
    const user = await User.findById(user_id);
    if (!user) {
      return next(new ErrorResponse('User not found', 404));
    }

    // Create invoice data for Duitku
    const invoiceData = {
      user_id: user._id,
      email: user.email,
      amount: amount,
      product_details: 'Subscription Payment'
    };

    // Create invoice via Duitku
    const duitkuInvoice = await createDuitkuInvoice(invoiceData);

    // Save to database
    const invoice = await Invoice.create({
      user_id: user._id,
      order_id: duitkuInvoice.order_id,
      payment_url: duitkuInvoice.payment_url,
      reference: duitkuInvoice.reference,
      amount: duitkuInvoice.amount,
      expiry_time: duitkuInvoice.expiry_time
    });

    // Send payment URL to user via Telegram
    if (user.chat_id) {
      let paymentMessage = `Please complete your payment: ${duitkuInvoice.payment_url}`;
      const template = await MessageTemplate.findOne({ name: 'payment_request' });
      if (template) {
        paymentMessage = template.content.replace('{{payment_url}}', duitkuInvoice.payment_url)
                                        .replace('{{amount}}', duitkuInvoice.amount);
      }
      
      await sendTelegramMessage(user.chat_id, paymentMessage);
    }

    res.status(201).json({
      success: true,
      data: invoice
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Handle Duitku callback
// @route   POST /api/invoices/callback
// @access  Public
exports.handleCallback = async (req, res) => {
  try {
    const { 
      merchantcode, 
      amount, 
      transactionid, 
      resultcode, 
      reference, 
      signature 
    } = req.body;

    // Verify signature
    const isValid = verifySignature({
      merchantcode,
      amount,
      transactionid,
      signature
    });

    if (!isValid) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid signature' 
      });
    }

    // Find invoice by reference
    const invoice = await Invoice.findOne({ reference: reference });
    if (!invoice) {
      return res.status(404).json({ 
        success: false, 
        message: 'Invoice not found' 
      });
    }

    let responseMessage = 'Callback received';
    
    if (resultcode === '00') {
      // Payment successful
      invoice.status = 'paid';
      await invoice.save();

      // Update user subscription
      const user = await User.findById(invoice.user_id);
      if (user) {
        user.subscription_status = 'active';
        user.subscription_end = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days from now
        await user.save();

        // Create payment history
        await PaymentHistory.create({
          user_id: user._id,
          invoice_id: invoice._id,
          amount: invoice.amount,
          payment_method: 'Duitku',
          paid_at: new Date()
        });

        // Send success message to user
        if (user.chat_id) {
          let successMessage = `Payment successful! Your subscription is now active.`;
          const template = await MessageTemplate.findOne({ name: 'payment_success' });
          if (template) {
            successMessage = template.content.replace('{{amount}}', invoice.amount)
                                            .replace('{{expiry_date}}', user.subscription_end.toISOString().split('T')[0]);
          }
          
          await sendTelegramMessage(user.chat_id, successMessage);
        }
      }
      
      responseMessage = 'Payment successful';
    } else {
      // Payment failed
      invoice.status = 'failed';
      await invoice.save();
      
      responseMessage = 'Payment failed';
    }

    // Send 200 OK response to Duitku
    res.status(200).json({ 
      message: responseMessage 
    });
  } catch (error) {
    console.error('Error handling callback:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
};

// @desc    Get user invoices
// @route   GET /api/invoices
// @access  Private
exports.getInvoices = async (req, res, next) => {
  try {
    const invoices = await Invoice.find({ user_id: req.user.id })
      .populate('user_id', 'name email')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: invoices
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single invoice
// @route   GET /api/invoices/:id
// @access  Private
exports.getInvoice = async (req, res, next) => {
  try {
    const invoice = await Invoice.findOne({
      _id: req.params.id,
      user_id: req.user.id
    }).populate('user_id', 'name email');

    if (!invoice) {
      return next(new ErrorResponse('Invoice not found', 404));
    }

    res.status(200).json({
      success: true,
      data: invoice
    });
  } catch (error) {
    next(error);
  }
};