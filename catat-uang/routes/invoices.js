const express = require('express');
const { createInvoice, handleCallback, getInvoices, getInvoice } = require('../controllers/invoiceController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.route('/create').post(protect, createInvoice);
router.route('/callback').post(handleCallback); // Public route for Duitku callback
router.route('/').get(protect, getInvoices);
router.route('/:id').get(protect, getInvoice);

module.exports = router;