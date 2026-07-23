const mongoose = require('mongoose');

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
  amenities: [{
    type: String,
    trim: true,
  }],
  price: {
    type: Number,
    required: [true, 'Room price is required'],
    min: [0, 'Price cannot be negative'],
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters'],
  },
  image: {
    type: String,
    trim: true,
    default: 'https://via.placeholder.com/400x300?text=Room+Image',
  },
  images: [{
    type: String,
    trim: true,
  }],
}, {
  timestamps: true,
});

// Index for faster queries
roomSchema.index({ status: 1 });
roomSchema.index({ name: 1 });

module.exports = mongoose.model('Room', roomSchema);