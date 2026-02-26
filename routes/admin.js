const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const bookingController = require('../controllers/bookingController');
const { requireAdmin } = require('../middleware/auth');

// Admin login routes (public)
router.get('/login', adminController.getLogin);
router.post('/login', adminController.postLogin);

// Admin logout
router.get('/logout', adminController.logout);

// Admin dashboard
router.get('/dashboard', requireAdmin, adminController.getDashboard);

// Protected admin routes - require authentication
router.get('/bookings', requireAdmin, bookingController.getAllBookings);

// View booking details (admin only) - must be before other routes to avoid conflicts
router.get('/booking/:id', requireAdmin, bookingController.getBookingDetails);

// Cancel booking (admin only)
router.get('/cancel/:id', requireAdmin, bookingController.cancelBooking);

// Admin management
router.get('/management', requireAdmin, adminController.getManagement);
router.get('/users', requireAdmin, adminController.getAllUsers);

// Room management
router.get('/rooms', requireAdmin, adminController.getAllRooms);
router.get('/rooms/new', requireAdmin, adminController.getCreateRoom);
router.get('/rooms/edit/:id', requireAdmin, adminController.getEditRoom);
router.post('/rooms/new', requireAdmin, adminController.saveRoom);
router.post('/rooms/edit/:id', requireAdmin, adminController.saveRoom);

// Delete operations
router.delete('/room/:id', requireAdmin, adminController.deleteRoom);
router.delete('/booking/:id', requireAdmin, adminController.deleteBooking);
router.delete('/user/:id', requireAdmin, adminController.deleteUser);

module.exports = router;

