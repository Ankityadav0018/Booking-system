require('dotenv').config();
const express = require('express');
const session = require('express-session');
const MongoStore = require('connect-mongo').default;
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const connectDB = require('./config/database');
const errorHandler = require('./middleware/errorHandler.middleware');
const activityLogger = require('./middleware/activityLogger.middleware');
const authRoutes = require('./routes/auth.routes');
const routes = require('./routes/index.routes');
const adminRoutes = require('./routes/admin.routes');

// Connect to database
connectDB();

// Initialize Cron Jobs (Skip in Vercel serverless environment)
if (!process.env.VERCEL) {
  const initCronJobs = require('./cron/jobs');
  initCronJobs();
}
const app = express();

// Security middleware - relaxed CSP for development
app.use(helmet({
  contentSecurityPolicy: false, // Disable CSP to allow CSS loading
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
});
app.use('/api/', limiter);

// Trust first proxy (essential for Vercel/production where Node is behind a reverse proxy)
app.set('trust proxy', 1);

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET || 'your-secret-key-change-this-in-production',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    clientPromise: connectDB().then((m) => m.connection.getClient()),
    collectionName: 'sessions',
    ttl: 24 * 60 * 60, // 1 day
  }),
  cookie: {
    secure: process.env.NODE_ENV === 'production', // Use secure cookies in production
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
  },
}));

// Body parser middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// View engine setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Static files - MUST be before routes and activity logger
// Serve static files from public directory with proper content types
app.use(express.static(path.join(__dirname, 'public'), {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.css')) {
      res.setHeader('Content-Type', 'text/css; charset=utf-8');
      // Disable caching in development
      if (process.env.NODE_ENV !== 'production') {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      }
    } else if (filePath.endsWith('.js')) {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      if (process.env.NODE_ENV !== 'production') {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      }
    }
  },
}));

// Activity logging middleware (after static files)
app.use(activityLogger);

// Make user info available to all views
const Booking = require('./models/Booking.model');

app.use(async (req, res, next) => {
  res.locals.isAdmin = req.session && req.session.isAdmin;
  res.locals.isAuthenticated = req.session && req.session.userId;
  res.locals.userName = req.session ? req.session.userName : null;
  res.locals.userEmail = req.session ? req.session.userEmail : null;
  res.locals.userRole = req.session ? req.session.userRole : null;
  
  res.locals.hasLongTermBooking = false;
  if (req.session && req.session.userId) {
    try {
      const longTermBooking = await Booking.findOne({ 
        userId: req.session.userId,
        bookingType: 'long_term' 
      });
      if (longTermBooking) {
        res.locals.hasLongTermBooking = true;
      }
    } catch (err) {
      console.error('Error checking long term bookings:', err);
    }
  }
  next();
});

// Auth routes (login/signup)
app.use('/', authRoutes);

// Temporary test route for debugging
app.get('/test-route', (req, res) => {
  res.send('Test route hit!');
});

// Root redirect to login if not authenticated (must be after auth routes)
app.get('/', (req, res) => {
  if (req.session && req.session.userId) {
    if (req.session.isAdmin) {
      return res.redirect('/admin/dashboard');
    }
    return res.redirect('/home');
  }
  res.redirect('/login');
});

// Protected routes (requires authentication)
app.use('/', routes);

// Admin routes (protected)
app.use('/admin', adminRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).render('error', {
    error: {
      status: 404,
      message: 'Page not found',
    },
    title: '404 - Not Found',
  });
});

// Error handler (must be last)
app.use(errorHandler);

const PORT = process.env.PORT || 3000;

// Only listen if not running on Vercel (Vercel uses module.exports)
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on http://localhost:${PORT}`);
  });
}

// Export for Vercel serverless functions
module.exports = app;
