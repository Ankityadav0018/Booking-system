const mongoose = require('mongoose');

const rentLedgerSchema = new mongoose.Schema({
  tenantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  roomId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room',
    required: true,
  },
  ledgerType: {
    type: String,
    enum: ['rent', 'utility'],
    default: 'rent',
  },
  month: {
    type: Date, // Stores the 1st of the month for which rent is due
    required: true,
  },
  amountDue: {
    type: Number,
    required: true,
    min: 0,
  },
  amountPaid: {
    type: Number,
    default: 0,
    min: 0,
  },
  dueDate: {
    type: Date,
    required: true,
  },
  paidDate: {
    type: Date,
  },
  status: {
    type: String,
    enum: ['pending', 'paid', 'overdue', 'partially_paid'],
    default: 'pending',
  },
  penaltyApplied: {
    type: Boolean,
    default: false,
  }
}, {
  timestamps: true,
});

rentLedgerSchema.index({ tenantId: 1, month: 1 });
rentLedgerSchema.index({ status: 1 });
// dueDate index: used in getRentLedger sort and overdue cron jobs
rentLedgerSchema.index({ dueDate: 1 });
rentLedgerSchema.index({ roomId: 1 });

module.exports = mongoose.model('RentLedger', rentLedgerSchema);
