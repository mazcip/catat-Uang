const axios = require('axios');
const crypto = require('crypto');
require('dotenv').config();

const MERCHANT_CODE = process.env.DUITKU_MERCHANT_CODE;
const SECRET_KEY = process.env.DUITKU_SECRET_KEY;
const BASE_URL = 'https://api.duitku.com';

// Create invoice
const createInvoice = async (params) => {
  try {
    const {
      user_id,
      email,
      amount,
      currency = 'IDR',
      product_details = 'Subscription Payment',
      callback_url = `${process.env.BASE_URL}/api/invoices/callback`,
      return_url = `${process.env.BASE_URL}/payment-success`
    } = params;

    // Generate order id
    const order_id = `INV-${Date.now()}-${user_id}`;

    // Create signature
    const signature = crypto
      .createHash('sha256')
      .update(`${MERCHANT_CODE}${order_id}${amount}${SECRET_KEY}`)
      .digest('hex');

    const payload = {
      merchantcode: MERCHANT_CODE,
      customeremail: email,
      amount: parseFloat(amount),
      currency: currency,
      productcode: 'SUBSCRIPTION',
      orderid: order_id,
      callbackurl: callback_url,
      returnurl: return_url,
      signature: signature,
      productdetails: product_details
    };

    const response = await axios.post(`${BASE_URL}/api/send`, payload, {
      headers: {
        'Content-Type': 'application/json'
      }
    });

    return {
      order_id,
      payment_url: response.data.paymenturl,
      reference: response.data.reference,
      amount: parseFloat(amount),
      expiry_time: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours from now
    };
  } catch (error) {
    console.error('Error creating Duitku invoice:', error.response?.data || error.message);
    throw error;
  }
};

// Verify signature for callback
const verifySignature = (params) => {
  const { merchantcode, amount, transactionid, signature } = params;
  
  const expectedSignature = crypto
    .createHash('sha256')
    .update(`${merchantcode}${transactionid}${amount}${SECRET_KEY}`)
    .digest('hex');
  
  return expectedSignature === signature;
};

// Check payment status
const checkPaymentStatus = async (params) => {
  try {
    const { merchantcode, transactionid, signature } = params;
    
    // Verify signature
    if (!verifySignature(params)) {
      throw new Error('Invalid signature');
    }

    const payload = {
      merchantcode,
      transactionid,
      signature
    };

    const response = await axios.post(`${BASE_URL}/api/transactionstatus`, payload, {
      headers: {
        'Content-Type': 'application/json'
      }
    });

    return response.data;
  } catch (error) {
    console.error('Error checking payment status:', error.response?.data || error.message);
    throw error;
  }
};

module.exports = {
  createInvoice,
  verifySignature,
  checkPaymentStatus
};