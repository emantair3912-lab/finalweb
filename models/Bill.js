/**
 * Mongoose Bill Schema (models/Bill.js)
 * Stores itemized electricity invoices and payment status.
 */
const mongoose = require('mongoose');

const billSchema = new mongoose.Schema({
  billId:        { type: String, required: true, unique: true },
  customerId:    { type: String, required: true, index: true },
  customerName:  { type: String, required: true },
  month:         { type: String, required: true },
  dueDate:       { type: String, required: true },
  units:         { type: Number, required: true, min: 0 },
  rate:          { type: Number, required: true },
  energyCharges: { type: Number, required: true },
  fixedCharges:  { type: Number, required: true },
  taxes:         { type: Number, required: true },
  totalAmount:   { type: Number, required: true },
  status:        { type: String, enum: ['Unpaid', 'Paid', 'Overdue', 'Pending'], default: 'Unpaid' },
  paidDate:      { type: String, default: null },
  paymentMethod: { type: String, default: null },
  transactionId: { type: String, default: null }
}, { timestamps: true });

module.exports = mongoose.model('Bill', billSchema);

