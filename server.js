
/**
 * PowerShift Express + Mongoose Server
 * Serves static frontend pages and REST API endpoints under /api/*
 */

const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');

// Load local .env file if available
// Render uses its own Environment Variables
const envPath = path.join(__dirname, '.env');

if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .forEach(line => {
      const [key, ...value] = line.split('=');

      if (
        key &&
        !key.trim().startsWith('#') &&
        !process.env[key.trim()]
      ) {
        process.env[key.trim()] = value.join('=').trim();
      }
    });
}

// Import project modules
const { calculateBill } = require('./utils/tariff');
const { seedDatabase } = require('./config/seed');

const authRoutes = require('./routes/authRoutes');
const customerRoutes = require('./routes/customerRoutes');
const adminRoutes = require('./routes/adminRoutes');

// Initialize Express
const app = express();

// Environment configuration
const PORT = process.env.PORT || 5500;
const MONGODB_URI = process.env.MONGODB_URI;

// Middleware
app.use(express.json());
app.use(express.static(__dirname));

// Health Check API
app.get('/api/health', (req, res) => {
  const dbStates = [
    'disconnected',
    'connected',
    'connecting',
    'disconnecting'
  ];

  res.json({
    status: 'ok',
    database: dbStates[mongoose.connection.readyState] || 'unknown'
  });
});

// Electricity Bill Estimator API
app.get('/api/estimate', (req, res) => {
  const units = Number(req.query.units) || 0;
  const rate = req.query.rate
    ? Number(req.query.rate)
    : undefined;

  res.json(calculateBill(units, rate));
});

// Authentication Routes
app.use('/api/auth', authRoutes);

// Customer Routes
app.use('/api/customer', customerRoutes);

// Admin Routes
app.use('/api/admin', adminRoutes);

// Connect MongoDB and Start Server
async function startServer() {
  try {
    if (!MONGODB_URI) {
      throw new Error('MONGODB_URI environment variable is missing.');
    }

    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 10000
    });

    console.log('✅ Connected to MongoDB successfully');

    // Seed demo data
    await seedDatabase();

    // Start Express server
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 PowerShift running on port ${PORT}`);
    });

  } catch (error) {
    console.error('❌ Server startup failed:', error.message);
    process.exit(1);
  }
}

// Run application
startServer();
