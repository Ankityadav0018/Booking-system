const mongoose = require('mongoose');

const wishlistSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  roomId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room',
    required: true,
  },
}, {
  timestamps: true,
});

wishlistSchema.index({ userId: 1 });
wishlistSchema.index({ userId: 1, roomId: 1 }, { unique: true });

module.exports = mongoose.model('Wishlist', wishlistSchema);
