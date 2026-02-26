const express = require('express');
const router = express.Router();
const roomController = require('../controllers/roomController');
const bookingController = require('../controllers/bookingController');
const { validateBooking } = require('../middleware/validator');
const { requireAuth } = require('../middleware/requireAuth');
const mainController = require('../controllers/mainController');

// Home page - show all rooms (requires authentication)
router.get('/home', requireAuth, roomController.getAllRooms);

// Rent Pay page (requires authentication)
router.get('/rent-pay', requireAuth, mainController.getRentPayPage);

// Room routes (requires authentication)
router.get('/book/:id', requireAuth, roomController.getRoomById);
router.post('/book/:id', requireAuth, validateBooking, bookingController.createBooking);

// Booking routes (requires authentication)
router.get('/payment/:id', requireAuth, bookingController.getBookingById);
router.post('/payment/:id', requireAuth, bookingController.processPayment);

// Customer bookings page (requires authentication - shows user's own bookings)
router.get('/bookings', requireAuth, bookingController.getUserBookings);

// User booking details page (requires authentication - shows user's own booking)
router.get('/booking/:id', requireAuth, bookingController.getUserBookingDetails);

// Seed rooms (development only)
router.get('/seed', roomController.seedRooms);

// API endpoint to get booked dates for a room
router.get('/api/room/:id/booked-dates', requireAuth, roomController.getBookedDates);

module.exports = router;

