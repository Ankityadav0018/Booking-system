const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin.controller');
const bookingController = require('../controllers/booking.controller');
const reviewController = require('../controllers/review.controller');
const { requireAdmin } = require('../middleware/auth.middleware');
const multer = require('multer');
const path = require('path');

// Configure multer for utility bill uploads
const billStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'public/uploads/bills/'),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname))
});
const uploadBill = multer({
  storage: billStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowed = /pdf|jpg|jpeg|png/;
    const extOk = allowed.test(path.extname(file.originalname).toLowerCase());
    const mimeOk = allowed.test(file.mimetype);
    if (extOk && mimeOk) return cb(null, true);
    cb(new Error('Only PDF/image files allowed'));
  }
});

// Configure multer for room image uploads
const roomImageStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'public/uploads/rooms/'),
  filename: (req, file, cb) => cb(null, 'room-' + Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname))
});
const uploadRoomImages = multer({
  storage: roomImageStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB per image
  fileFilter: (req, file, cb) => {
    const allowed = /jpg|jpeg|png|webp/;
    const extOk = allowed.test(path.extname(file.originalname).toLowerCase());
    if (extOk) return cb(null, true);
    cb(new Error('Only image files allowed (jpg, png, webp)'));
  }
});

// Admin login / logout
router.get('/login', (req, res) => res.redirect('/login'));
router.post('/login', (req, res) => res.redirect('/login'));
router.get('/logout', adminController.logout);

// Admin dashboard
router.get('/dashboard', requireAdmin, adminController.getDashboard);

// Bookings
router.get('/bookings', requireAdmin, bookingController.getAllBookings);
router.get('/booking/:id', requireAdmin, bookingController.getBookingDetails);
router.get('/cancel/:id', requireAdmin, bookingController.cancelBooking);

// Users
router.get('/users', requireAdmin, adminController.getAllUsers);
router.post('/users/create-admin', requireAdmin, adminController.createAdmin);

// PG Management
router.get('/tenants', requireAdmin, adminController.getTenants);
router.get('/rent-ledger', requireAdmin, adminController.getRentLedger);
router.post('/rent-ledger/:id/pay', requireAdmin, adminController.payRent);
router.get('/maintenance', requireAdmin, adminController.getMaintenanceRequests);
router.post('/maintenance/:id/status', requireAdmin, adminController.updateMaintenanceStatus);

// Room management
router.get('/rooms', requireAdmin, adminController.getAllRooms);
router.get('/rooms/new', requireAdmin, adminController.getCreateRoom);
router.get('/rooms/edit/:id', requireAdmin, adminController.getEditRoom);
router.post('/rooms/new', requireAdmin, uploadRoomImages.array('roomImages', 10), adminController.saveRoom);
router.post('/rooms/edit/:id', requireAdmin, uploadRoomImages.array('roomImages', 10), adminController.saveRoom);

// Rent history for a room
router.get('/rooms/:id/rent-history', requireAdmin, adminController.getRentHistory);

// Delete operations
router.delete('/room/:id', requireAdmin, adminController.deleteRoom);
router.delete('/booking/:id', requireAdmin, adminController.deleteBooking);
router.delete('/user/:id', requireAdmin, adminController.deleteUser);

// Utilities Module
router.get('/utilities', requireAdmin, adminController.getUtilities);
router.post('/utilities/upload', requireAdmin, uploadBill.single('billFile'), adminController.uploadUtilityBill);

// KYC Approval
router.post('/kyc/:id/approve', requireAdmin, adminController.approveKyc);
router.post('/kyc/:id/reject', requireAdmin, adminController.rejectKyc);

// Review moderation
router.post('/reviews/:id/hide', requireAdmin, reviewController.hideReview);

module.exports = router;
