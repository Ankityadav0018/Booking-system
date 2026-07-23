const express = require('express');
const router = express.Router();
const roomController = require('../controllers/room.controller');
const bookingController = require('../controllers/booking.controller');
const { validateBooking } = require('../middleware/validator.middleware');
const { requireAuth, requireCustomer } = require('../middleware/requireAuth.middleware');
const mainController = require('../controllers/main.controller');
const authController = require('../controllers/auth.controller');
const tenantController = require('../controllers/tenant.controller');
const reviewController = require('../controllers/review.controller');
const wishlistController = require('../controllers/wishlist.controller');
const notificationController = require('../controllers/notification.controller');
const multer = require('multer');
const path = require('path');

const kycStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'public/uploads/kyc/'),
  filename: (req, file, cb) => cb(null, 'kyc-' + Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname))
});
const uploadKyc = multer({
  storage: kycStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
});

// Home page - show all rooms
router.get('/home', requireAuth, roomController.getAllRooms);

// Sitemap
router.get('/sitemap.xml', mainController.getSitemap);

// Rent Pay page
router.get('/rent-pay', requireAuth, mainController.getRentPayPage);

// Profile & Bookings
router.get('/profile', requireAuth, authController.getProfile);
router.post('/profile', requireAuth, authController.updateProfile);
router.get('/bookings', requireAuth, bookingController.getUserBookings);
router.post('/bookings/:id/cancel', requireAuth, bookingController.cancelBooking);

// Tenant Dashboard
router.get('/tenant/dashboard', requireAuth, tenantController.getTenantDashboard);
router.post('/tenant/maintenance/new', requireAuth, tenantController.createMaintenanceRequest);
router.post('/tenant/notice', requireAuth, tenantController.giveNotice);

// Room routes
router.get('/room/:id', roomController.getRoomDetails);
router.get('/book/:id', requireCustomer, roomController.getRoomById);
router.post('/book/:id', requireCustomer, uploadKyc.array('memberIdFile[]', 5), validateBooking, bookingController.createBooking);

// Agreement routes
router.get('/agreement/:id', requireCustomer, bookingController.getAgreementPage);
router.post('/agreement/:id', requireCustomer, bookingController.acceptAgreement);

// Payment routes
const paymentController = require('../controllers/payment.controller');
router.get('/payment/:id', requireCustomer, paymentController.getPaymentPage);
router.post('/api/payment/create-order', requireAuth, paymentController.createOrder);
router.post('/api/payment/verify', requireAuth, paymentController.verifyPayment);

// Booking details
router.get('/bookings', requireAuth, bookingController.getUserBookings);
router.get('/booking/:id', requireAuth, bookingController.getUserBookingDetails);

// Seed rooms (dev only)
router.get('/seed', roomController.seedRooms);

// API endpoint to get booked dates for a room
router.get('/api/room/:id/booked-dates', requireAuth, roomController.getBookedDates);
router.get('/api/room/:id/vacancy-windows', requireAuth, roomController.getVacancyWindows);

// Reviews (public GET, auth POST)
router.get('/api/rooms/:id/reviews', reviewController.getRoomReviews);
router.post('/api/rooms/:id/reviews', requireAuth, reviewController.createReview);

// Wishlist
router.post('/api/wishlist/toggle/:roomId', requireAuth, wishlistController.toggle);
router.get('/wishlist', requireAuth, wishlistController.getWishlist);

// Notifications
router.get('/api/notifications', requireAuth, notificationController.getNotifications);
router.post('/api/notifications/mark-read', requireAuth, notificationController.markAllRead);
router.post('/api/notifications/:id/read', requireAuth, notificationController.markRead);

module.exports = router;
