const mongoose = require('mongoose');

const rentHistorySchema = new mongoose.Schema({
  changedBy: { type: String, trim: true },
  changedAt: { type: Date, default: Date.now },
  oldMonthlyRent: { type: Number },
  newMonthlyRent: { type: Number },
  oldSecurityDeposit: { type: Number },
  newSecurityDeposit: { type: Number },
  reason: { type: String, trim: true },
});

const roomSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Room name is required'],
    unique: true,
    trim: true,
  },
  status: {
    type: String,
    enum: ['vacant', 'occupied', 'maintenance'],
    default: 'vacant',
  },
  capacity: {
    type: Number,
    required: [true, 'Room capacity is required'],
    min: [1, 'Capacity must be at least 1'],
  },
  amenities: [{ type: String, trim: true }],
  price: {
    type: Number,
    required: [true, 'Room price is required'],
    min: [0, 'Price cannot be negative'],
  },
  description: {
    type: String,
    trim: true,
    maxlength: [1000, 'Description cannot exceed 1000 characters'],
  },
  image: {
    type: String,
    trim: true,
    default: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
  },
  images: [{ type: String, trim: true }],
  pgType: {
    type: String,
    enum: ['male', 'female', 'co-ed'],
    default: 'co-ed'
  },
  sharingType: {
    type: String,
    enum: ['single', 'double', 'triple', 'dorm'],
    default: 'single'
  },
  monthlyRent: {
    type: Number,
    min: [0, 'Monthly rent cannot be negative']
  },
  securityDeposit: {
    type: Number,
    min: [0, 'Security deposit cannot be negative']
  },
  noticePeriodDays: {
    type: Number,
    default: 30,
  },
  landmarks: [{ type: String, trim: true }],
  avgRating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5
  },
  reviewsCount: {
    type: Number,
    default: 0,
    min: 0
  },
  rentHistory: [rentHistorySchema],
}, {
  timestamps: true,
});

roomSchema.index({ status: 1 });
roomSchema.index({ name: 1 });
roomSchema.index({ pgType: 1 });
roomSchema.index({ sharingType: 1 });
roomSchema.index({ price: 1 });
roomSchema.index({ monthlyRent: 1 });

roomSchema.virtual('isWishlisted').get(function() {
  return this._isWishlisted || false;
}).set(function(v) {
  this._isWishlisted = v;
});

// Ensure virtuals are included when converting to JSON/Object
roomSchema.set('toJSON', { virtuals: true });
roomSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Room', roomSchema);
