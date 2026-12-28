/**
 * Mongoose Payment Schema (models/Payment.js)
 * Stores payment transactions linked to bills and customers.
 */
const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  txnId:        { type: String, required: true, unique: true },
  billId:       { type: String, required: true },
  customerId:   { type: String, required: true, index: true },
  customerName: { type: String, required: true },
  amount:       { type: Number, required: true, min: 0 },
  method:       { type: String, required: true },
  reference:    { type: String, required: true },
  status:       { type: String, enum: ['Completed', 'Pending Confirmation'], default: 'Completed' },
  paidAt:       { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('Payment', paymentSchema);

