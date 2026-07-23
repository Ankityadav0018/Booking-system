const mongoose = require('mongoose');

const maintenanceRequestSchema = new mongoose.Schema({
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
  description: {
    type: String,
    required: true,
    trim: true,
  },
  status: {
    type: String,
    enum: ['pending', 'in_progress', 'resolved'],
    default: 'pending',
  },
  raisedAt: {
    type: Date,
    default: Date.now,
  },
  resolvedAt: {
    type: Date,
  },
}, {
  timestamps: true,
});

maintenanceRequestSchema.index({ status: 1 });
maintenanceRequestSchema.index({ roomId: 1 });
maintenanceRequestSchema.index({ tenantId: 1 });

module.exports = mongoose.model('MaintenanceRequest', maintenanceRequestSchema);
