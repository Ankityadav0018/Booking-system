const mongoose = require('mongoose');

const utilityBillSchema = new mongoose.Schema({
  roomId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room',
    required: true
  },
  billType: {
    type: String,
    enum: ['electricity', 'water', 'maintenance', 'wifi', 'other'],
    required: true
  },
  billingMonth: {
    type: Date,
    required: true
  },
  totalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  unitsConsumed: {
    type: Number,
    min: 0
  },
  billFile: {
    type: String,
    required: true // Path to the uploaded document
  },
  status: {
    type: String,
    enum: ['pending', 'processed'],
    default: 'pending'
  },
  splitAcross: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, { timestamps: true });

module.exports = mongoose.model('UtilityBill', utilityBillSchema);
