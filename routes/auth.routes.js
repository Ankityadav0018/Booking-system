const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { requireAuth } = require('../middleware/auth.middleware');

// Login/Signup page
router.get('/login', authController.getLogin);

// Customer signup
router.post('/signup', authController.postSignup);

// Customer login
router.post('/login', authController.postLogin);

// Guest Login
router.post('/guest-login', authController.postGuestLogin);

// Logout
router.get('/logout', authController.logout);

// User Profile
router.get('/profile', requireAuth, authController.getProfile);

module.exports = router;

