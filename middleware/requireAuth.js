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

module.exports = {
  requireAuth,
  isAuthenticated,
};

