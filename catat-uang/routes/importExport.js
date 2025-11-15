const express = require('express');
const { importCSV, importXLSX, exportCSV, exportXLSX, exportPDF } = require('../controllers/importExportController');
const { protect } = require('../middleware/auth');
const fileUpload = require('express-fileupload');

const router = express.Router();

// Enable file uploads
router.use(fileUpload());

router.route('/import/csv')
  .post(protect, importCSV);

router.route('/import/xlsx')
  .post(protect, importXLSX);

router.route('/export/csv')
  .get(protect, exportCSV);

router.route('/export/xlsx')
  .get(protect, exportXLSX);

router.route('/export/pdf')
  .get(protect, exportPDF);

module.exports = router;