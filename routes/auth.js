const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

// Login/Signup page
router.get('/login', authController.getLogin);

// Customer signup
router.post('/signup', authController.postSignup);

// Customer login
router.post('/login', authController.postLogin);

// Logout
router.get('/logout', authController.logout);

module.exports = router;

