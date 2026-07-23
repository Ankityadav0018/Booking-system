const Wishlist = require('../models/Wishlist.model');
const asyncHandler = require('../middleware/asyncHandler.middleware');

// POST /api/wishlist/toggle/:roomId
exports.toggle = asyncHandler(async (req, res) => {
  const userId = req.session.userId;
  const roomId = req.params.roomId;

  if (!userId) {
    return res.status(401).json({ success: false, message: 'Login required' });
  }

  const existing = await Wishlist.findOne({ userId, roomId });
  if (existing) {
    await existing.deleteOne();
    return res.json({ success: true, wishlisted: false });
  } else {
    await Wishlist.create({ userId, roomId });
    return res.json({ success: true, wishlisted: true });
  }
});

// GET /wishlist — show user's saved rooms
exports.getWishlist = asyncHandler(async (req, res) => {
  const userId = req.session.userId;
  const items = await Wishlist.find({ userId }).populate('roomId').sort({ createdAt: -1 });
  res.render('wishlist', {
    title: 'My Wishlist',
    rooms: items.map(i => i.roomId).filter(Boolean),
    wishlistedIds: items.map(i => i.roomId?._id?.toString()),
  });
});
