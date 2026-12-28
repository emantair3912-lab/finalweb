/**
 * Authentication REST API Routes (routes/authRoutes.js)
 * Handles registration, sign-in, and active user verification.
 */
const express = require('express');
const User = require('../models/User');
const { hashPassword, verifyPassword, createToken, requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

// Helper to sanitize user object before sending to client (never send passwordHash!)
const safeUser = (u) => ({
  id: u._id,
  customerId: u.customerId,
  name: u.name,
  email: u.email,
  phone: u.phone,
  address: u.address,
  role: u.role,
  meterNo: u.meterNo,
  bookmarks: u.bookmarks || []
});

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, phone, address, password, confirmPassword } = req.body;
    if (!name || !email || !password) return res.status(400).json({ message: 'Name, email, and password are required.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'Invalid email format.' });
    if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    if (password !== confirmPassword) return res.status(400).json({ message: 'Passwords do not match.' });

    const existing = await User.findOne({ email: email.trim().toLowerCase() });
    if (existing) return res.status(409).json({ message: 'Email is already registered.' });

    const user = await User.create({
      customerId: `CUST-${Math.floor(100000 + Math.random() * 900000)}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash: hashPassword(password),
      phone: (phone || '').trim() || '+92 300 0000000',
      address: (address || '').trim() || 'Demo Residence, Islamabad',
      role: 'user',
      meterNo: `MTR-${Math.floor(10000 + Math.random() * 90000)}`
    });

    const token = createToken({ id: user._id, customerId: user.customerId, email: user.email, role: user.role });
    res.status(201).json({ message: 'Account created successfully!', token, user: safeUser(user), redirect: 'dashboard.html' });
  } catch (err) {
    res.status(500).json({ message: 'Registration error: ' + err.message });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required.' });

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = createToken({ id: user._id, customerId: user.customerId, email: user.email, role: user.role });
    res.json({
      message: `Welcome back, ${user.name}!`,
      token,
      user: safeUser(user),
      redirect: user.role === 'admin' ? 'admin.html' : 'dashboard.html'
    });
  } catch (err) {
    res.status(500).json({ message: 'Login error: ' + err.message });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ message: 'User not found.' });
  res.json({ user: safeUser(user) });
});

module.exports = router;

