/**
 * Mongoose Consumption Schema (models/Consumption.js)
 * Stores monthly kWh meter readings per customer.
 */
const mongoose = require('mongoose');

const consumptionSchema = new mongoose.Schema({
  recordId:      { type: String, required: true, unique: true },
  customerId:    { type: String, required: true, index: true },
  month:         { type: String, required: true },
  units:         { type: Number, required: true, min: 0 },
  meterNo:       { type: String, required: true },
  date:          { type: String, required: true },
  estimatedBill: { type: Number, required: true, min: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Consumption', consumptionSchema);

