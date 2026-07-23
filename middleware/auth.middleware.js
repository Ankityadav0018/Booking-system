// Admin authentication middleware
const requireAdmin = (req, res, next) => {
  if (req.session && req.session.isAdmin) {
    return next();
  }
  
  // Redirect to admin login if not authenticated
  res.redirect('/admin/login');
};

// Check if user is admin (for views)
const isAdmin = (req) => {
  return req.session && req.session.isAdmin;
};

// Check if user is authenticated (customer or guest)
const requireAuth = (req, res, next) => {
  if (req.session && req.session.userId) {
    return next();
  }
  res.redirect('/login');
};

module.exports = {
  requireAdmin,
  isAdmin,
  requireAuth,
};

