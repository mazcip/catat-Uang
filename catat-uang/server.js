const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const { scheduleCronJobs } = require('./utils/cronJobs');
const initializeTemplates = require('./utils/initializeTemplates');
const initializeAdmin = require('./utils/initializeAdmin');

// Load environment variables
dotenv.config();

// Connect to database
connectDB();

// Initialize message templates
initializeTemplates();

// Initialize admin user
initializeAdmin();

// Schedule cron jobs
scheduleCronJobs();

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ extended: false }));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api/categories', require('./routes/categories'));
app.use('/api/budgets', require('./routes/budgets'));
app.use('/api/invoices', require('./routes/invoices'));
app.use('/api/activity-logs', require('./routes/activityLogs'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/telegram', require('./routes/telegram'));
app.use('/api/import-export', require('./routes/importExport'));

// Telegram Bot Webhook Route
app.use('/bot', require('./routes/telegram'));

// Error handling middleware
app.use(require('./middleware/error'));

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully');
  server.close(() => {
    console.log('Process terminated');
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received. Shutting down gracefully');
  server.close(() => {
    console.log('Process terminated');
  });
});