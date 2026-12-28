/**
 * Customer REST API Routes (routes/customerRoutes.js)
 * All routes protected by requireAuth middleware.
 */
const express = require('express');
const User = require('../models/User');
const Consumption = require('../models/Consumption');
const Bill = require('../models/Bill');
const Payment = require('../models/Payment');
const { requireAuth } = require('../middleware/authMiddleware');
const { calculateBill } = require('../utils/tariff');

const router = express.Router();
router.use(requireAuth);

// GET /api/customer/dashboard — fetches consumption, bills & payments for signed-in user
router.get('/dashboard', async (req, res) => {
  try {
    const { customerId } = req.user;
    const [consumption, bills, payments] = await Promise.all([
      Consumption.find({ customerId }).sort({ date: -1 }),
      Bill.find({ customerId }).sort({ createdAt: -1 }),
      Payment.find({ customerId }).sort({ paidAt: -1 })
    ]);
    res.json({ consumption, bills, payments });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/customer/consumption — logs new reading & generates corresponding unpaid bill
router.post('/consumption', async (req, res) => {
  try {
    const { month, units, date } = req.body;
    const numericUnits = Number(units);
    if (!month || !date || isNaN(numericUnits) || numericUnits <= 0) {
      return res.status(400).json({ message: 'Valid month, date, and positive units are required.' });
    }

    const user = await User.findById(req.user.id);
    const calc = calculateBill(numericUnits);

    const record = await Consumption.create({
      recordId: `REC-${Math.floor(100000 + Math.random() * 900000)}`,
      customerId: user.customerId,
      month: month.trim(),
      units: numericUnits,
      meterNo: user.meterNo,
      date,
      estimatedBill: calc.totalAmount
    });

    const bill = await Bill.create({
      billId: `BILL-${Math.floor(100000 + Math.random() * 900000)}`,
      customerId: user.customerId,
      customerName: user.name,
      month: month.trim(),
      dueDate: date,
      status: 'Unpaid',
      ...calc
    });

    res.status(201).json({ record, bill });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/customer/payments — processes simulated bill settlement with duplicate check
router.post('/payments', async (req, res) => {
  try {
    const { billId, method, reference } = req.body;
    if (!billId || !method) return res.status(400).json({ message: 'Bill ID and payment method are required.' });

    const bill = await Bill.findOne({ billId, customerId: req.user.customerId });
    if (!bill) return res.status(404).json({ message: 'Bill not found.' });
    if (bill.status === 'Paid' || bill.status === 'Pending') {
      return res.status(409).json({ message: 'Duplicate payment blocked: bill is already Paid or Pending.' });
    }

    const isCash = method.toLowerCase().includes('cash');
    const txnId = `TXN-${Math.floor(100000 + Math.random() * 900000)}`;

    const payment = await Payment.create({
      txnId,
      billId: bill.billId,
      customerId: bill.customerId,
      customerName: bill.customerName,
      amount: bill.totalAmount,
      method,
      reference: (reference || '').trim() || 'DEMO-REF',
      status: isCash ? 'Pending Confirmation' : 'Completed'
    });

    bill.status = isCash ? 'Pending' : 'Paid';
    bill.paidDate = new Date().toISOString().split('T')[0];
    bill.paymentMethod = method;
    bill.transactionId = txnId;
    await bill.save();

    res.status(201).json({ payment, bill });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/customer/profile — updates user profile details
router.put('/profile', async (req, res) => {
  try {
    const { name, phone, address } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ message: 'Name is required.' });

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { name: name.trim(), phone: (phone || '').trim(), address: (address || '').trim() },
      { new: true }
    );
    res.json({
      user: {
        id: user._id, customerId: user.customerId, name: user.name, email: user.email,
        phone: user.phone, address: user.address, role: user.role, meterNo: user.meterNo, bookmarks: user.bookmarks
      }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/customer/bookmarks/:tipId — toggles an energy tip bookmark
router.post('/bookmarks/:tipId', async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    const tipId = req.params.tipId;
    const idx = user.bookmarks.indexOf(tipId);
    if (idx === -1) user.bookmarks.push(tipId);
    else user.bookmarks.splice(idx, 1);
    await user.save();
    res.json({ bookmarks: user.bookmarks });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

