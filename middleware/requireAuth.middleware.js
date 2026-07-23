// Require authentication middleware (for customers)
const requireAuth = (req, res, next) => {
  if (req.session && req.session.userId) {
    return next();
  }
  
  // Redirect to login if not authenticated
  res.redirect('/login');
};

// Check if user is authenticated (for views)
const isAuthenticated = (req) => {
  return req.session && req.session.userId;
};

// Require customer role (not guest)
const requireCustomer = (req, res, next) => {
  if (req.session && req.session.userId && req.session.userRole !== 'guest') {
    return next();
  }
  
  // Redirect to login if guest or not authenticated, preserving the destination
  res.redirect('/login?redirect=' + encodeURIComponent(req.originalUrl) + '&error=please login first to book room');
};

module.exports = {
  requireAuth,
  isAuthenticated,
  requireCustomer,
};

