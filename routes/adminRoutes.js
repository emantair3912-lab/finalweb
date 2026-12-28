/**
 * Administrator REST API Routes (routes/adminRoutes.js)
 * Protected by requireAuth + requireAdmin role guard.
 */
const express = require('express');
const User = require('../models/User');
const Consumption = require('../models/Consumption');
const Bill = require('../models/Bill');
const Payment = require('../models/Payment');
const { requireAuth, requireAdmin, hashPassword } = require('../middleware/authMiddleware');
const { calculateBill } = require('../utils/tariff');
const { seedDatabase } = require('../config/seed');

const router = express.Router();
router.use(requireAuth, requireAdmin);

// GET /api/admin/overview — fetches all customers, bills, payments & readings
router.get('/overview', async (req, res) => {
  try {
    const [customers, bills, payments, consumption] = await Promise.all([
      User.find({ role: { $ne: 'admin' } }).select('-passwordHash').sort({ createdAt: -1 }),
      Bill.find({}).sort({ createdAt: -1 }),
      Payment.find({}).sort({ paidAt: -1 }),
      Consumption.find({}).sort({ date: -1 })
    ]);
    res.json({ customers, bills, payments, consumption });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Customer CRUD
router.post('/customers', async (req, res) => {
  try {
    const { name, email, phone } = req.body;
    if (!name || !email) return res.status(400).json({ message: 'Name and email are required.' });
    if (await User.findOne({ email: email.trim().toLowerCase() })) {
      return res.status(409).json({ message: 'Email already exists.' });
    }
    const customer = await User.create({
      customerId: `CUST-${Math.floor(100000 + Math.random() * 900000)}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash: hashPassword('User123!'),
      phone: (phone || '').trim() || '+92 300 0000000',
      role: 'user',
      meterNo: `MTR-${Math.floor(10000 + Math.random() * 90000)}`
    });
    res.status(201).json({ customer });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put('/customers/:id', async (req, res) => {
  try {
    const { name, phone, address } = req.body;
    const customer = await User.findByIdAndUpdate(req.params.id, { name, phone, address }, { new: true }).select('-passwordHash');
    if (!customer) return res.status(404).json({ message: 'Customer not found.' });
    res.json({ customer });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.delete('/customers/:id', async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'Customer deleted.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Bill Management
router.post('/bills', async (req, res) => {
  try {
    const { customerId, month, units, dueDate } = req.body;
    const numericUnits = Number(units);
    if (!customerId || !month || !dueDate || isNaN(numericUnits) || numericUnits <= 0) {
      return res.status(400).json({ message: 'Valid customer, month, positive units, and due date required.' });
    }
    const cust = await User.findOne({ customerId });
    const calc = calculateBill(numericUnits);
    const bill = await Bill.create({
      billId: `BILL-${Math.floor(100000 + Math.random() * 900000)}`,
      customerId,
      customerName: cust ? cust.name : 'Consumer',
      month: month.trim(),
      dueDate,
      status: 'Unpaid',
      ...calc
    });
    res.status(201).json({ bill });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.patch('/bills/:billId/status', async (req, res) => {
  try {
    const bill = await Bill.findOneAndUpdate({ billId: req.params.billId }, { status: req.body.status }, { new: true });
    if (!bill) return res.status(404).json({ message: 'Bill not found.' });
    res.json({ bill });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.delete('/bills/:billId', async (req, res) => {
  try {
    await Bill.findOneAndDelete({ billId: req.params.billId });
    res.json({ message: 'Bill deleted.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Consumption Meter Reading Logging
router.post('/consumption', async (req, res) => {
  try {
    const { customerId, month, units, date } = req.body;
    const numericUnits = Number(units);
    if (!customerId || !month || !date || isNaN(numericUnits) || numericUnits <= 0) {
      return res.status(400).json({ message: 'Valid customer, month, date, and positive units required.' });
    }
    const cust = await User.findOne({ customerId });
    const record = await Consumption.create({
      recordId: `REC-${Math.floor(100000 + Math.random() * 900000)}`,
      customerId,
      month: month.trim(),
      units: numericUnits,
      meterNo: cust ? cust.meterNo : 'MTR-000',
      date,
      estimatedBill: calculateBill(numericUnits).totalAmount
    });
    res.status(201).json({ record });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Reset Demo Data
router.post('/reset', async (req, res) => {
  try {
    await seedDatabase(true);
    res.json({ message: 'Demo database reset to factory defaults.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

