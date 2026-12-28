
/**
 * PowerShift Express + Mongoose Server
 * Express REST API + Static Frontend
 */


/**
 * PowerShift Express + Mongoose Server
 * Netlify Functions compatible backend
 */


require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const path = require('path');

const { calculateBill } = require('./utils/tariff');

const authRoutes = require('./routes/authRoutes');
const customerRoutes = require('./routes/customerRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Frontend files
app.use(express.static(__dirname));

// MongoDB connection
const MONGODB_URI = process.env.MONGODB_URI;

let connectionPromise = null;

async function connectDB() {
  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI is missing from environment variables.');
  }

  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 10000
    }).catch(error => {
      connectionPromise = null;
      throw error;
    });
  }

  await connectionPromise;
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    database: mongoose.connection.readyState === 1
      ? 'connected'
      : 'disconnected'
  });
});

// Electricity bill estimator
app.get('/api/estimate', (req, res) => {
  const units = Number(req.query.units) || 0;
  const rate = req.query.rate
    ? Number(req.query.rate)
    : undefined;

  res.json(calculateBill(units, rate));
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/customer', customerRoutes);
app.use('/api/admin', adminRoutes);

// Export for Netlify
module.exports = { app, connectDB };

// Local development server
if (require.main === module) {
  const PORT = process.env.PORT || 5500;

  connectDB()
    .then(() => {
      console.log('Connected to MongoDB successfully');

      app.listen(PORT, '0.0.0.0', () => {
        console.log(`PowerShift running on port ${PORT}`);
      });
    })
    .catch(error => {
      console.error('Server startup failed:', error.message);
      process.exit(1);
    });
}
