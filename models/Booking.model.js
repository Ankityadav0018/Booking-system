const mongoose = require('mongoose');

const kycMemberSchema = new mongoose.Schema({
  name: { type: String, trim: true },
  idNumber: { type: String, trim: true }, // Aadhaar/PAN number
  idFile: { type: String, trim: true },   // uploaded file path
  relation: { type: String, trim: true, default: 'self' },
});

const bookingSchema = new mongoose.Schema({
  bookingNumber: {
    type: String,
    unique: true,
  },
  user: {
    type: String,
    required: [true, 'User name is required'],
    trim: true,
    maxlength: [100, 'Name cannot exceed 100 characters'],
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
  },
  phone: {
    type: String,
    trim: true,
  },
  room: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room',
    required: [true, 'Room is required'],
  },
  date: {
    type: Date,
    required: [true, 'Booking date is required'],
  },
  checkInDate: {
    type: Date,
    required: [true, 'Check-in date is required'],
  },
  checkOutDate: {
    type: Date,
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled', 'completed'],
    default: 'pending',
  },
  amount: {
    type: Number,
    required: [true, 'Amount is required'],
    min: [0, 'Amount cannot be negative'],
  },
  paymentDate: {
    type: Date,
  },

  // Payment tracking
  paymentId: { type: String, trim: true },
  orderId: { type: String, trim: true },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'failed', 'refunded', 'refund_pending'],
    default: 'pending',
  },
  paymentMethod: { type: String, trim: true },
  refundAmount: { type: Number, default: 0 },
  refundStatus: {
    type: String,
    enum: ['none', 'pending', 'processed'],
    default: 'none',
  },
  refundDate: { type: Date },
  refundReason: { type: String, trim: true },

  // PG / Long-Term specific fields
  bookingType: {
    type: String,
    enum: ['long_term', 'short_stay'],
    default: 'short_stay',
  },
  expectedMoveOutDate: { type: Date },
  actualMoveOutDate: { type: Date },
  noticeGivenDate: { type: Date },

  // KYC — text ID number (legacy) + per-member KYC objects (new)
  kycDocuments: [{ type: String, trim: true }], // text ID numbers / doc paths
  kycMembers: [kycMemberSchema],                 // per-member structured KYC
  kycStatus: {
    type: String,
    enum: ['pending', 'verified', 'rejected'],
    default: 'pending',
  },
  agreementAccepted: {
    type: Boolean,
    default: false,
  },
  emergencyContactName: { type: String, trim: true },
  emergencyContactPhone: { type: String, trim: true },
}, {
  timestamps: true,
});

bookingSchema.pre('save', function(next) {
  if (!this.bookingNumber) {
    // Generate an 8-digit numeric string
    this.bookingNumber = Math.floor(10000000 + Math.random() * 90000000).toString();
  }
  next();
});

bookingSchema.index({ room: 1, date: 1, status: 1 });
bookingSchema.index({ user: 1 });
bookingSchema.index({ userId: 1 });
bookingSchema.index({ date: 1 });
bookingSchema.index({ bookingType: 1, status: 1 });
// Compound index for date-range overlap conflict check in booking.controller.js
bookingSchema.index({ room: 1, status: 1, checkInDate: 1, checkOutDate: 1 });
// For vacancy and checkout-range lookups on the admin dashboard
bookingSchema.index({ status: 1, checkOutDate: 1 });
bookingSchema.index({ status: 1, expectedMoveOutDate: 1 });

module.exports = mongoose.model('Booking', bookingSchema);
