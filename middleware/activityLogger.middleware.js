const Activity = require('../models/Activity.model');

const activityLogger = (req, res, next) => {
  // Skip logging for static assets
  if (req.path.startsWith('/css') || 
      req.path.startsWith('/js') || 
      req.path.startsWith('/images') ||
      req.path.startsWith('/style.css') ||
      req.path.startsWith('/script.js') ||
      req.path.endsWith('.css') ||
      req.path.endsWith('.js') ||
      req.path.endsWith('.png') ||
      req.path.endsWith('.jpg') ||
      req.path.endsWith('.ico') ||
      req.path.endsWith('.svg')) {
    return next();
  }

  // Log activity asynchronously (don't block request)
  // Use process.nextTick to ensure it doesn't block
  process.nextTick(async () => {
    try {
      await Activity.create({
        user: req.ip || 'unknown',
        action: `${req.method} ${req.path}`,
        timestamp: new Date(),
        method: req.method,
        path: req.path,
      });
    } catch (error) {
      // Don't throw error, just log it silently
      // Only log in development
      if (process.env.NODE_ENV === 'development') {
        console.error('Activity logging error:', error.message);
      }
    }
  });

  next();
};

module.exports = activityLogger;

