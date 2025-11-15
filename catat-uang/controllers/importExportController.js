const Transaction = require('../models/Transaction');
const Category = require('../models/Category');
const User = require('../models/User');
const fs = require('fs');
const csv = require('csv-parser');
const createCsvWriter = require('csv-writer').createObjectCsvWriter;
const XLSX = require('xlsx');
const ErrorResponse = require('../utils/ErrorResponse');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

// @desc    Import transactions from CSV
// @route   POST /api/transactions/import/csv
// @access  Private
exports.importCSV = async (req, res, next) => {
  try {
    if (!req.files || Object.keys(req.files).length === 0) {
      return next(new ErrorResponse('No file uploaded', 400));
    }

    const file = req.files.file;
    
    // Validate file type
    const allowedTypes = ['text/csv', 'application/vnd.ms-excel'];
    if (!allowedTypes.includes(file.mimetype)) {
      return next(new ErrorResponse('Invalid file type. Please upload a CSV file.', 400));
    }

    // Create a temporary file path
    const tempPath = `./temp_${uuidv4()}.csv`;
    file.mv(tempPath, async (err) => {
      if (err) {
        return next(new ErrorResponse('Error saving uploaded file', 500));
      }

      try {
        // Parse CSV and create transactions
        const results = [];
        const errors = [];

        fs.createReadStream(tempPath)
          .pipe(csv())
          .on('data', (row) => {
            results.push(row);
          })
          .on('end', async () => {
            // Remove the temp file
            fs.unlinkSync(tempPath);

            // Validate and process each row
            const validTransactions = [];
            for (let i = 0; i < results.length; i++) {
              const row = results[i];
              try {
                // Validate required fields
                if (!row.type || !row.amount || !row.note) {
                  errors.push(`Row ${i + 1}: Missing required fields (type, amount, note)`);
                  continue;
                }

                // Validate type
                if (!['in', 'out'].includes(row.type.toLowerCase())) {
                  errors.push(`Row ${i + 1}: Invalid type. Use 'in' or 'out'`);
                  continue;
                }

                // Validate amount
                const amount = parseInt(row.amount);
                if (isNaN(amount) || amount <= 0) {
                  errors.push(`Row ${i + 1}: Invalid amount`);
                  continue;
                }

                // Find or create category
                let category = await Category.findOne({
                  user_id: req.user.id,
                  name: row.category || 'Umum',
                  type: row.type.toLowerCase()
                });

                if (!category) {
                  category = await Category.create({
                    user_id: req.user.id,
                    name: row.category || 'Umum',
                    type: row.type.toLowerCase()
                  });
                }

                // Create transaction object
                validTransactions.push({
                  user_id: req.user.id,
                  type: row.type.toLowerCase(),
                  amount: amount,
                  note: row.note,
                  category_id: category._id,
                  date: row.date ? new Date(row.date) : new Date()
                });
              } catch (rowError) {
                errors.push(`Row ${i + 1}: ${rowError.message}`);
              }
            }

            // Save valid transactions
            let successCount = 0;
            for (const transactionData of validTransactions) {
              try {
                await Transaction.create(transactionData);
                successCount++;
              } catch (createError) {
                errors.push(`Error creating transaction: ${createError.message}`);
              }
            }

            res.status(200).json({
              success: true,
              message: `${successCount} transactions imported successfully`,
              errors: errors.length > 0 ? errors : undefined
            });
          });
      } catch (error) {
        // Remove temp file in case of error
        if (fs.existsSync(tempPath)) {
          fs.unlinkSync(tempPath);
        }
        next(error);
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Import transactions from XLSX
// @route   POST /api/transactions/import/xlsx
// @access  Private
exports.importXLSX = async (req, res, next) => {
  try {
    if (!req.files || Object.keys(req.files).length === 0) {
      return next(new ErrorResponse('No file uploaded', 400));
    }

    const file = req.files.file;
    
    // Validate file type
    if (!file.mimetype.includes('sheet')) {  // Includes both xls and xlsx
      return next(new ErrorResponse('Invalid file type. Please upload an Excel file.', 400));
    }

    // Create a temporary file path
    const tempPath = `./temp_${uuidv4()}.xlsx`;
    file.mv(tempPath, async (err) => {
      if (err) {
        return next(new ErrorResponse('Error saving uploaded file', 500));
      }

      try {
        // Read Excel file
        const workbook = XLSX.readFile(tempPath);
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const results = XLSX.utils.sheet_to_json(sheet);

        // Remove the temp file
        fs.unlinkSync(tempPath);

        // Validate and process each row
        const validTransactions = [];
        const errors = [];
        
        for (let i = 0; i < results.length; i++) {
          const row = results[i];
          try {
            // Validate required fields
            if (!row.type || !row.amount || !row.note) {
              errors.push(`Row ${i + 1}: Missing required fields (type, amount, note)`);
              continue;
            }

            // Validate type
            if (!['in', 'out'].includes(row.type.toLowerCase())) {
              errors.push(`Row ${i + 1}: Invalid type. Use 'in' or 'out'`);
              continue;
            }

            // Validate amount
            const amount = parseInt(row.amount);
            if (isNaN(amount) || amount <= 0) {
              errors.push(`Row ${i + 1}: Invalid amount`);
              continue;
            }

            // Find or create category
            let category = await Category.findOne({
              user_id: req.user.id,
              name: row.category || 'Umum',
              type: row.type.toLowerCase()
            });

            if (!category) {
              category = await Category.create({
                user_id: req.user.id,
                name: row.category || 'Umum',
                type: row.type.toLowerCase()
              });
            }

            // Create transaction object
            validTransactions.push({
              user_id: req.user.id,
              type: row.type.toLowerCase(),
              amount: amount,
              note: row.note,
              category_id: category._id,
              date: row.date ? new Date(row.date) : new Date()
            });
          } catch (rowError) {
            errors.push(`Row ${i + 1}: ${rowError.message}`);
          }
        }

        // Save valid transactions
        let successCount = 0;
        for (const transactionData of validTransactions) {
          try {
            await Transaction.create(transactionData);
            successCount++;
          } catch (createError) {
            errors.push(`Error creating transaction: ${createError.message}`);
          }
        }

        res.status(200).json({
          success: true,
          message: `${successCount} transactions imported successfully`,
          errors: errors.length > 0 ? errors : undefined
        });
      } catch (error) {
        // Remove temp file in case of error
        if (fs.existsSync(tempPath)) {
          fs.unlinkSync(tempPath);
        }
        next(error);
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Export transactions to CSV
// @route   GET /api/transactions/export/csv
// @access  Private
exports.exportCSV = async (req, res, next) => {
  try {
    // Get date range from query params (optional)
    const { startDate, endDate } = req.query;
    
    let dateFilter = {};
    if (startDate && endDate) {
      dateFilter = {
        date: { 
          $gte: new Date(startDate), 
          $lte: new Date(endDate) 
        }
      };
    }

    // Get transactions for user
    const transactions = await Transaction.find({
      user_id: req.user.id,
      ...dateFilter
    })
    .populate('category_id', 'name');

    if (transactions.length === 0) {
      return next(new ErrorResponse('No transactions found to export', 404));
    }

    // Format data for CSV
    const csvData = transactions.map(transaction => ({
      type: transaction.type,
      amount: transaction.amount,
      note: transaction.note,
      category: transaction.category_id.name,
      date: transaction.date.toISOString().split('T')[0],
      created_at: transaction.createdAt.toISOString()
    }));

    // Create CSV writer
    const csvWriter = createCsvWriter({
      path: 'transactions_export.csv',
      header: [
        { id: 'type', title: 'Type' },
        { id: 'amount', title: 'Amount' },
        { id: 'note', title: 'Note' },
        { id: 'category', title: 'Category' },
        { id: 'date', title: 'Date' },
        { id: 'created_at', title: 'Created At' }
      ]
    });

    // Write to file
    await csvWriter.writeRecords(csvData);

    // Send file to client
    res.download('transactions_export.csv', `transactions_${Date.now()}.csv`, (err) => {
      if (err) {
        console.error('Error downloading file:', err);
      }
      // Delete file after download
      setTimeout(() => {
        if (fs.existsSync('transactions_export.csv')) {
          fs.unlinkSync('transactions_export.csv');
        }
      }, 5000);
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Export transactions to XLSX
// @route   GET /api/transactions/export/xlsx
// @access  Private
exports.exportXLSX = async (req, res, next) => {
  try {
    // Get date range from query params (optional)
    const { startDate, endDate } = req.query;
    
    let dateFilter = {};
    if (startDate && endDate) {
      dateFilter = {
        date: { 
          $gte: new Date(startDate), 
          $lte: new Date(endDate) 
        }
      };
    }

    // Get transactions for user
    const transactions = await Transaction.find({
      user_id: req.user.id,
      ...dateFilter
    })
    .populate('category_id', 'name');

    if (transactions.length === 0) {
      return next(new ErrorResponse('No transactions found to export', 404));
    }

    // Format data for Excel
    const excelData = transactions.map(transaction => ({
      Type: transaction.type,
      Amount: transaction.amount,
      Note: transaction.note,
      Category: transaction.category_id.name,
      Date: transaction.date.toISOString().split('T')[0],
      'Created At': transaction.createdAt.toISOString()
    }));

    // Create a new workbook
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(excelData);
    
    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(wb, ws, 'Transactions');
    
    // Generate buffer
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' });
    
    // Set headers and send file
    res.setHeader('Content-Disposition', `attachment; filename=transactions_${Date.now()}.xlsx`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch (error) {
    next(error);
  }
};

// @desc    Export transactions to PDF
// @route   GET /api/transactions/export/pdf
// @access  Private
exports.exportPDF = async (req, res, next) => {
  try {
    // For PDF export, we'll send HTML that can be converted to PDF on the client side
    // or use a library like puppeteer for server-side PDF generation
    // For now, we'll implement a simple HTML version
    
    // Get date range from query params (optional)
    const { startDate, endDate } = req.query;
    
    let dateFilter = {};
    if (startDate && endDate) {
      dateFilter = {
        date: { 
          $gte: new Date(startDate), 
          $lte: new Date(endDate) 
        }
      };
    }

    // Get transactions for user
    const transactions = await Transaction.find({
      user_id: req.user.id,
      ...dateFilter
    })
    .populate('category_id', 'name');

    if (transactions.length === 0) {
      return next(new ErrorResponse('No transactions found to export', 404));
    }

    // Calculate summary
    let totalIncome = 0;
    let totalExpense = 0;
    transactions.forEach(transaction => {
      if (transaction.type === 'in') {
        totalIncome += transaction.amount;
      } else {
        totalExpense += transaction.amount;
      }
    });

    // Generate HTML
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Transaction Report</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 20px; }
          h1 { color: #333; text-align: center; }
          .summary { background-color: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0; }
          table { width: 100%; border-collapse: collapse; margin: 20px 0; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
          th { background-color: #f2f2f2; }
          .income { color: green; }
          .expense { color: red; }
        </style>
      </head>
      <body>
        <h1>Transaction Report</h1>
        ${startDate && endDate ? `<p>Period: ${new Date(startDate).toLocaleDateString()} - ${new Date(endDate).toLocaleDateString()}</p>` : ''}
        
        <div class="summary">
          <h3>Summary</h3>
          <p><strong>Total Income:</strong> <span class="income">Rp ${totalIncome.toLocaleString()}</span></p>
          <p><strong>Total Expense:</strong> <span class="expense">Rp ${totalExpense.toLocaleString()}</span></p>
          <p><strong>Balance:</strong> <span class="${totalIncome - totalExpense >= 0 ? 'income' : 'expense'}">Rp ${(totalIncome - totalExpense).toLocaleString()}</span></p>
        </div>
        
        <table>
          <thead>
            <tr>
              <th>Type</th>
              <th>Amount</th>
              <th>Note</th>
              <th>Category</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            ${transactions.map(t => `
              <tr>
                <td class="${t.type}">${t.type === 'in' ? 'Income' : 'Expense'}</td>
                <td class="${t.type}">Rp ${t.amount.toLocaleString()}</td>
                <td>${t.note || ''}</td>
                <td>${t.category_id.name}</td>
                <td>${t.date.toISOString().split('T')[0]}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </body>
      </html>
    `;

    res.setHeader('Content-Type', 'text/html');
    res.setHeader('Content-Disposition', `attachment; filename=transactions_${Date.now()}.html`);
    res.send(html);
  } catch (error) {
    next(error);
  }
};