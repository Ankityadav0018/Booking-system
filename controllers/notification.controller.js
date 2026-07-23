const Notification = require('../models/Notification.model');
const asyncHandler = require('../middleware/asyncHandler.middleware');

// GET /api/notifications — get user notifications
exports.getNotifications = asyncHandler(async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.json({ success: false, notifications: [], unreadCount: 0 });

  const notifications = await Notification.find({ userId })
    .sort({ createdAt: -1 })
    .limit(20);

  const unreadCount = await Notification.countDocuments({ userId, isRead: false });

  res.json({ success: true, notifications, unreadCount });
});

// POST /api/notifications/mark-read — mark all as read
exports.markAllRead = asyncHandler(async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ success: false });

  await Notification.updateMany({ userId, isRead: false }, { isRead: true });
  res.json({ success: true });
});

// POST /api/notifications/:id/read — mark single as read
exports.markRead = asyncHandler(async (req, res) => {
  const userId = req.session.userId;
  await Notification.findOneAndUpdate({ _id: req.params.id, userId }, { isRead: true });
  res.json({ success: true });
});

// Helper: create notification (used by other controllers)
exports.createNotification = async (userId, title, message, type = 'system', link = '') => {
  try {
    await Notification.create({ userId, title, message, type, link });
  } catch (err) {
    console.error('Notification create error:', err.message);
  }
};
