const { body, validationResult } = require('express-validator');

// Validation middleware
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    // Format error messages for better display
    const errorMessages = errors.array().map(err => err.msg).join(', ');
    return res.status(400).render('error', {
      error: {
        status: 400,
        message: `Validation failed: ${errorMessages}`,
        details: errors.array(),
      },
      title: 'Validation Error',
    });
  }
  next();
};

// Booking validation rules
const validateBooking = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters')
    .escape(),
  body('email')
    .optional({ checkFalsy: true }) // Allow empty strings
    .if(body('email').notEmpty())
    .isEmail()
    .withMessage('Invalid email format')
    .normalizeEmail(),
  body('checkInDate')
    .notEmpty()
    .withMessage('Check-in date is required')
    .custom((value) => {
      // Check if it's a valid date string (YYYY-MM-DD format)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new Error('Invalid check-in date format. Please use YYYY-MM-DD format');
      }
      const selectedDate = new Date(value);
      if (isNaN(selectedDate.getTime())) {
        throw new Error('Invalid check-in date');
      }
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      selectedDate.setHours(0, 0, 0, 0);
      if (selectedDate < today) {
        throw new Error('Check-in date cannot be in the past');
      }
      return true;
    }),
  body('checkOutDate')
    .notEmpty()
    .withMessage('Check-out date is required')
    .custom((value, { req }) => {
      // Check if it's a valid date string (YYYY-MM-DD format)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new Error('Invalid check-out date format. Please use YYYY-MM-DD format');
      }
      const checkOutDate = new Date(value);
      if (isNaN(checkOutDate.getTime())) {
        throw new Error('Invalid check-out date');
      }
      if (!req.body.checkInDate) {
        throw new Error('Check-in date is required');
      }
      const checkInDate = new Date(req.body.checkInDate);
      checkInDate.setHours(0, 0, 0, 0);
      checkOutDate.setHours(0, 0, 0, 0);
      if (checkOutDate <= checkInDate) {
        throw new Error('Check-out date must be after check-in date');
      }
      return true;
    }),
  body('date')
    .optional({ checkFalsy: true }) // Keep for backward compatibility
    .custom((value) => {
      if (value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new Error('Invalid date format');
      }
      return true;
    }),
  body('phone')
    .trim()
    .notEmpty()
    .withMessage('Phone number is required')
    .matches(/^[+]?[(]?[0-9]{1,4}[)]?[-\s.]?[(]?[0-9]{1,4}[)]?[-\s.]?[0-9]{1,9}$/)
    .withMessage('Invalid phone number format. Use format like: +1 (555) 123-4567'),
  validate,
];

module.exports = {
  validate,
  validateBooking,
};

