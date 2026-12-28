/**
 * Mongoose User Schema (models/User.js)
 * Stores customers & admins with salted password hashes and bookmarked energy tips.
 */
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  customerId: { type: String, required: true, unique: true },
  name:       { type: String, required: true, trim: true },
  email:      { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  phone:      { type: String, default: '+92 300 0000000' },
  address:    { type: String, default: 'Islamabad, Pakistan' },
  role:       { type: String, enum: ['user', 'admin'], default: 'user' },
  meterNo:    { type: String, required: true },
  bookmarks:  { type: [String], default: [] }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);

