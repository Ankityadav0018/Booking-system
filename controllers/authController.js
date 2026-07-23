const User = require('../models/user');
const bcrypt = require('bcryptjs');
const asyncHandler = require('../middleware/asyncHandler');

// Show login/signup page (first page)
exports.getLogin = asyncHandler(async (req, res) => {
  // If already logged in, redirect based on role
  if (req.session && req.session.userId) {
    if (req.session.isAdmin) {
      return res.redirect('/admin/dashboard');
    }
    return res.redirect('/');
  }
  
  res.render('auth/login', {
    title: 'Login / Sign Up',
    error: req.query.error || null,
    success: req.query.success || null,
    activeTab: req.query.tab || 'login', // 'login' or 'signup'
  });
});

// Customer signup
exports.postSignup = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;
  
  // Validate input
  if (!name || !email || !password) {
    return res.redirect('/login?error=Please fill all required fields&tab=signup');
  }
  
  if (password.length < 6) {
    return res.redirect('/login?error=Password must be at least 6 characters&tab=signup');
  }
  
  // Check if user already exists
  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    return res.redirect('/login?error=Email already registered. Please login instead&tab=login');
  }
  
  // Hash password
  const hashedPassword = await bcrypt.hash(password, 10);
  
  // Create user
  const user = await User.create({
    name,
    email: email.toLowerCase(),
    password: hashedPassword,
    phone: phone || undefined,
    role: 'customer',
  });
  
  // Set session
  req.session.userId = user._id;
  req.session.userName = user.name;
  req.session.userEmail = user.email;
  req.session.userRole = user.role;
  req.session.isAdmin = false;
  
  // Redirect to login page after successful signup (user needs to login)
  res.redirect('/login?success=Account created successfully! Please login to continue.&tab=login');
});

// Customer login
exports.postLogin = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  
  // Validate input
  if (!email || !password) {
    return res.redirect('/login?error=Please enter both email and password&tab=login');
  }
  
  // Find user
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    return res.redirect('/login?error=Invalid email or password&tab=login');
  }
  
  // Check if user is active
  if (!user.isActive) {
    return res.redirect('/login?error=Your account has been deactivated&tab=login');
  }
  
  // Check password
  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    return res.redirect('/login?error=Invalid email or password&tab=login');
  }
  
  // Set session
  req.session.userId = user._id;
  req.session.userName = user.name;
  req.session.userEmail = user.email;
  req.session.userRole = user.role;
  req.session.isAdmin = user.role === 'admin';
  
  // Save session before redirecting
  req.session.save((err) => {
    if (err) {
      console.error('Session save error:', err);
      return res.redirect('/login?error=Error logging in. Please try again&tab=login');
    }
    
    // Redirect based on role
    if (user.role === 'admin') {
      return res.redirect('/admin/dashboard');
    }
    
    res.redirect('/home?success=Welcome back');
  });
});

// Logout
exports.logout = asyncHandler(async (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Session destroy error:', err);
    }
    res.redirect('/login');
  });
});

