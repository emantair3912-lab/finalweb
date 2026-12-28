/**
 * PowerShift Express + Mongoose Server (server.js)
 * Serves static frontend pages and exposes REST API endpoints under /api/*
 */
const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');

// Lightweight .env fallback if started without --env-file
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8').split(/\r?\n/).forEach(line => {
    const [k, ...v] = line.split('=');
    if (k && !k.startsWith('#') && !process.env[k.trim()]) {
      process.env[k.trim()] = v.join('=').trim();
    }
  });
}

const { calculateBill } = require('./utils/tariff');
const { seedDatabase } = require('./config/seed');
const authRoutes = require('./routes/authRoutes');
const customerRoutes = require('./routes/customerRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();
const PORT = process.env.PORT || 5500;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/powershift';

// Middleware
app.use(express.json());
app.use(express.static(__dirname));

// Public health & estimator endpoints
app.get('/api/health', (req, res) => {
  const dbStates = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  res.json({ status: 'ok', database: dbStates[mongoose.connection.readyState] || 'unknown' });
});

app.get('/api/estimate', (req, res) => {
  const units = Number(req.query.units) || 0;
  const rate = req.query.rate ? Number(req.query.rate) : undefined;
  res.json(calculateBill(units, rate));
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/customer', customerRoutes);
app.use('/api/admin', adminRoutes);

// Connect to MongoDB, seed demo records, and start Express server
mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 })
  .then(async () => {
    console.log(`✅ Connected to MongoDB: ${MONGODB_URI}`);
    await seedDatabase();
    app.listen(PORT, () => console.log(`🚀 PowerShift running at http://localhost:${PORT}/`));
  })
  .catch((err) => {
    console.error('❌ MongoDB connection failed:', err.message);
    console.log('💡 Tip: Start local MongoDB or update MONGODB_URI in .env with your MongoDB Atlas connection string.');
  });
