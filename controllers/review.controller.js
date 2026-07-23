const Review = require('../models/Review.model');
const Room = require('../models/Room.model');
const Booking = require('../models/Booking.model');
const asyncHandler = require('../middleware/asyncHandler.middleware');

// POST /api/rooms/:id/reviews — create a review
exports.createReview = asyncHandler(async (req, res) => {
  const roomId = req.params.id;
  const userId = req.session.userId;
  const { rating, comment, bookingId } = req.body;

  if (!userId) {
    return res.status(401).json({ success: false, message: 'You must be logged in to review' });
  }

  const ratingNum = parseInt(rating);
  if (!ratingNum || ratingNum < 1 || ratingNum > 5) {
    return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
  }

  // Check if user already reviewed this room
  const existing = await Review.findOne({ userId, roomId });
  if (existing) {
    return res.status(400).json({ success: false, message: 'You have already reviewed this room' });
  }

  const review = await Review.create({
    userId,
    roomId,
    bookingId: bookingId || undefined,
    rating: ratingNum,
    comment: comment ? comment.trim() : '',
    isVisible: true,
  });

  // Update room avgRating and reviewsCount
  const allReviews = await Review.find({ roomId, isVisible: true });
  const avg = allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length;
  await Room.findByIdAndUpdate(roomId, {
    avgRating: Math.round(avg * 10) / 10,
    reviewsCount: allReviews.length,
  });

  res.json({ success: true, review });
});

// GET /api/rooms/:id/reviews — get reviews for a room (public)
exports.getRoomReviews = asyncHandler(async (req, res) => {
  const roomId = req.params.id;
  const page = parseInt(req.query.page) || 1;
  const limit = 10;

  const reviews = await Review.find({ roomId, isVisible: true })
    .populate('userId', 'name')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  const total = await Review.countDocuments({ roomId, isVisible: true });

  res.json({ success: true, reviews, total, page, pages: Math.ceil(total / limit) });
});

// POST /admin/reviews/:id/hide — admin hides a review
exports.hideReview = asyncHandler(async (req, res) => {
  await Review.findByIdAndUpdate(req.params.id, { isVisible: false });
  res.json({ success: true });
});
