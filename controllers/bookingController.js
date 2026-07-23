const Booking = require('../models/booking');
const Room = require('../models/room');
const asyncHandler = require('../middleware/asyncHandler');

// Create a new booking
exports.createBooking = asyncHandler(async (req, res) => {
  const { name, email, phone, checkInDate, checkOutDate, date } = req.body;
  const roomId = req.params.id;
  const userId = req.session.userId;

  // Check if room exists and is available
  const room = await Room.findById(roomId);
  if (!room) {
    return res.status(404).render('error', {
      error: {
        status: 404,
        message: 'Room not found',
      },
    });
  }

  // Use checkInDate/checkOutDate if provided, otherwise fall back to date
  let bookingCheckIn, bookingCheckOut, bookingDate;
  
  if (checkInDate && checkOutDate) {
    bookingCheckIn = new Date(checkInDate);
    bookingCheckOut = new Date(checkOutDate);
    bookingCheckIn.setHours(0, 0, 0, 0);
    bookingCheckOut.setHours(0, 0, 0, 0);
    bookingDate = bookingCheckIn; // For backward compatibility
    
    // Validate date range
    if (bookingCheckOut <= bookingCheckIn) {
      return res.status(400).render('error', {
        error: {
          status: 400,
          message: 'Check-out date must be after check-in date',
        },
      });
    }
    
    // Check for overlapping bookings (date range overlap)
    // Two date ranges overlap if: start1 < end2 && start2 < end1
    const overlappingBooking = await Booking.findOne({
      room: roomId,
      status: { $in: ['confirmed', 'pending'] },
      $or: [
        // New booking starts before existing ends AND new booking ends after existing starts
        {
          checkInDate: { $exists: true, $lt: bookingCheckOut },
          checkOutDate: { $exists: true, $gt: bookingCheckIn }
        },
        // Fallback for old single-date bookings
        {
          checkInDate: { $exists: false },
          date: {
            $gte: bookingCheckIn,
            $lt: bookingCheckOut
          }
        }
      ]
    });

    if (overlappingBooking) {
      return res.status(400).render('error', {
        error: {
          status: 400,
          message: 'Room is already booked for the selected date range. Please choose different dates.',
        },
      });
    }
  } else if (date) {
    // Backward compatibility: single date booking
    bookingDate = new Date(date);
    bookingDate.setHours(0, 0, 0, 0);
    bookingCheckIn = bookingDate;
    bookingCheckOut = new Date(bookingDate);
    bookingCheckOut.setDate(bookingCheckOut.getDate() + 1);
    
    // Check for existing bookings on this date
    const startOfDay = new Date(bookingDate);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(bookingDate);
    endOfDay.setUTCHours(23, 59, 59, 999);

    const existingBooking = await Booking.findOne({
      room: roomId,
      $or: [
        {
          date: {
            $gte: startOfDay,
            $lte: endOfDay
          }
        },
        {
          checkInDate: { $lte: endOfDay },
          checkOutDate: { $gt: startOfDay }
        }
      ],
      status: { $in: ['confirmed', 'pending'] },
    });

    if (existingBooking) {
      return res.status(400).render('error', {
        error: {
          status: 400,
          message: 'Room is already booked for this date',
        },
      });
    }
  } else {
    return res.status(400).render('error', {
      error: {
        status: 400,
        message: 'Please provide check-in and check-out dates',
      },
    });
  }

  // Calculate amount based on nights
  const nights = Math.ceil((bookingCheckOut - bookingCheckIn) / (1000 * 60 * 60 * 24));
  const totalAmount = nights * (room.price || 100);

  // Create booking (link to logged-in user)
  const booking = await Booking.create({
    user: name || req.session.userName,
    email: email || req.session.userEmail || undefined,
    phone: phone || undefined,
    userId: userId,
    room: roomId,
    date: bookingDate, // For backward compatibility
    checkInDate: bookingCheckIn,
    checkOutDate: bookingCheckOut,
    status: 'pending',
    amount: totalAmount,
  });

  res.redirect(`/payment/${booking._id}`);
});

// Get booking by ID (for payment page - customers)
exports.getBookingById = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id).populate('room');
  
  if (!booking) {
    return res.status(404).render('error', {
      error: {
        status: 404,
        message: 'Booking not found',
      },
      title: 'Error',
    });
  }

  res.render('payment', {
    booking,
    title: 'Payment',
  });
});

// Get booking details (for admin view)
exports.getBookingDetails = asyncHandler(async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id).populate('room');
    
    if (!booking) {
      return res.status(404).render('error', {
        error: {
          status: 404,
          message: 'Booking not found',
        },
        title: 'Error',
      });
    }

    res.render('admin/booking-details', {
      booking,
      title: 'Booking Details',
    });
  } catch (error) {
    console.error('Error fetching booking details:', error);
    return res.status(500).render('error', {
      error: {
        status: 500,
        message: 'Error loading booking details. Please check the booking ID.',
      },
      title: 'Error',
    });
  }
});

// Get user's own booking details (for customers)
exports.getUserBookingDetails = asyncHandler(async (req, res) => {
  try {
    const bookingId = req.params.id;
    const userId = req.session.userId;
    const userName = req.session.userName;
    
    if (!userId) {
      return res.status(401).redirect('/login?error=Please log in to view booking details');
    }
    
    const booking = await Booking.findById(bookingId).populate('room');
    
    if (!booking) {
      return res.status(404).render('error', {
        error: {
          status: 404,
          message: 'Booking not found',
        },
        title: 'Error',
      });
    }

    // Verify that the booking belongs to the logged-in user
    // Check by userId if available, otherwise check by user name (for backward compatibility)
    const isOwner = (booking.userId && booking.userId.toString() === userId.toString()) ||
                    (!booking.userId && userName && booking.user && booking.user.toLowerCase() === userName.toLowerCase());
    
    if (!isOwner) {
      return res.status(403).render('error', {
        error: {
          status: 403,
          message: 'You do not have permission to view this booking',
        },
        title: 'Access Denied',
      });
    }

    res.render('user-booking-details', {
      booking,
      title: 'My Booking Details',
    });
  } catch (error) {
    console.error('Error fetching user booking details:', error);
    // Handle invalid ObjectId format
    if (error.name === 'CastError') {
      return res.status(400).render('error', {
        error: {
          status: 400,
          message: 'Invalid booking ID format',
        },
        title: 'Error',
      });
    }
    return res.status(500).render('error', {
      error: {
        status: 500,
        message: 'Error loading booking details. Please check the booking ID.',
      },
      title: 'Error',
    });
  }
});

// Process payment
exports.processPayment = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id).populate('room');
  
  if (!booking) {
    return res.status(404).render('error', {
      error: {
        status: 404,
        message: 'Booking not found',
      },
    });
  }

  if (booking.status === 'confirmed') {
    return res.render('payment-success', {
      booking,
      message: 'This booking is already confirmed',
      title: 'Payment Confirmed',
    });
  }

  // Update booking status
  booking.status = 'confirmed';
  booking.paymentDate = new Date();
  await booking.save();

  // Update room status if needed
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (booking.date.getTime() === today.getTime()) {
    const room = await Room.findById(booking.room._id);
    room.status = 'occupied';
    await room.save();
  }

  res.render('payment-success', {
    booking,
    message: 'Payment successful! Booking confirmed.',
    title: 'Payment Successful',
  });
});

// Get user's own bookings (for customers)
exports.getUserBookings = asyncHandler(async (req, res) => {
  const userId = req.session.userId;
  const { search, dateFrom, dateTo } = req.query;
  
  // Build query - only user's bookings
  let query = { userId: userId };
  
  // Filter by date range
  if (dateFrom || dateTo) {
    query.date = {};
    if (dateFrom) {
      query.date.$gte = new Date(dateFrom);
    }
    if (dateTo) {
      const endDate = new Date(dateTo);
      endDate.setHours(23, 59, 59, 999);
      query.date.$lte = endDate;
    }
  }
  
  // Get user's bookings
  const bookings = await Booking.find(query)
    .populate('room')
    .sort({ date: -1, createdAt: -1 })
    .limit(50);
  
  res.render('user-bookings', {
    bookings,
    userName: req.session.userName,
    filters: {
      search: search || '',
      dateFrom: dateFrom || '',
      dateTo: dateTo || '',
    },
    title: 'My Bookings',
  });
});

// Get public bookings (for customers - shows all bookings) - DEPRECATED
exports.getPublicBookings = asyncHandler(async (req, res) => {
  const { search, dateFrom, dateTo } = req.query;
  
  // Build query
  let query = {};
  
  // Filter by date range
  if (dateFrom || dateTo) {
    query.date = {};
    if (dateFrom) {
      query.date.$gte = new Date(dateFrom);
    }
    if (dateTo) {
      const endDate = new Date(dateTo);
      endDate.setHours(23, 59, 59, 999);
      query.date.$lte = endDate;
    }
  }
  
  // Search by name
  if (search) {
    query.user = { $regex: search, $options: 'i' };
  }
  
  // Get bookings (only confirmed and pending, sorted by date)
  const bookings = await Booking.find({
    ...query,
    status: { $in: ['confirmed', 'pending'] },
  })
    .populate('room')
    .sort({ date: -1, createdAt: -1 })
    .limit(50);
  
  // Get basic statistics
  const stats = {
    total: await Booking.countDocuments({ status: { $in: ['confirmed', 'pending'] } }),
    today: await Booking.countDocuments({
      date: { 
        $gte: new Date(new Date().setHours(0, 0, 0, 0)),
        $lt: new Date(new Date().setHours(23, 59, 59, 999))
      },
      status: { $in: ['confirmed', 'pending'] },
    }),
  };
  
  res.render('public-bookings', {
    bookings,
    stats,
    filters: {
      search: search || '',
      dateFrom: dateFrom || '',
      dateTo: dateTo || '',
    },
    title: 'Bookings',
  });
});

// Get all bookings (for admin/view)
exports.getAllBookings = asyncHandler(async (req, res) => {
  const { status, search, dateFrom, dateTo, sortBy = 'date' } = req.query;
  
  // Build query
  let query = {};
  
  // Filter by status
  if (status && status !== 'all') {
    query.status = status;
  }
  
  // Filter by date range
  if (dateFrom || dateTo) {
    query.date = {};
    if (dateFrom) {
      query.date.$gte = new Date(dateFrom);
    }
    if (dateTo) {
      const endDate = new Date(dateTo);
      endDate.setHours(23, 59, 59, 999);
      query.date.$lte = endDate;
    }
  }
  
  // Search by name, email, or phone
  if (search) {
    query.$or = [
      { user: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
    ];
  }
  
  // Sort options
  let sortOption = {};
  switch (sortBy) {
    case 'date':
      sortOption = { date: -1, createdAt: -1 };
      break;
    case 'name':
      sortOption = { user: 1 };
      break;
    case 'amount':
      sortOption = { amount: -1 };
      break;
    case 'created':
      sortOption = { createdAt: -1 };
      break;
    default:
      sortOption = { date: -1, createdAt: -1 };
  }
  
  // Get bookings
  const bookings = await Booking.find(query)
    .populate('room')
    .sort(sortOption)
    .limit(100);
  
  // Get statistics
  const stats = {
    total: await Booking.countDocuments(),
    confirmed: await Booking.countDocuments({ status: 'confirmed' }),
    pending: await Booking.countDocuments({ status: 'pending' }),
    cancelled: await Booking.countDocuments({ status: 'cancelled' }),
    totalRevenue: await Booking.aggregate([
      { $match: { status: 'confirmed' } },
      { $group: { _id: null, total: { $sum: { $ifNull: ['$amount', 0] } } } },
    ]).then(result => {
      const revenue = result[0]?.total || 0;
      return typeof revenue === 'number' ? revenue : 0;
    }),
  };
  
  // Get today's bookings
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  
  const todayBookings = await Booking.countDocuments({
    date: { $gte: today, $lt: tomorrow },
    status: { $in: ['confirmed', 'pending'] },
  });
  
  stats.todayBookings = todayBookings;
  
  res.render('bookings', {
    bookings,
    stats,
    isAdmin: true, // Only accessible to admins
    filters: {
      status: status || 'all',
      search: search || '',
      dateFrom: dateFrom || '',
      dateTo: dateTo || '',
      sortBy: sortBy || 'date',
    },
    title: 'Admin - All Bookings',
  });
});

// Cancel booking
exports.cancelBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id).populate('room');
  
  if (!booking) {
    return res.status(404).render('error', {
      error: {
        status: 404,
        message: 'Booking not found',
      },
    });
  }

  if (booking.status === 'cancelled') {
    return res.render('error', {
      error: {
        status: 400,
        message: 'Booking is already cancelled',
      },
    });
  }

  booking.status = 'cancelled';
  await booking.save();

  // Update room status if needed
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (booking.date.getTime() === today.getTime()) {
    const room = await Room.findById(booking.room._id);
    room.status = 'vacant';
    await room.save();
  }

  res.render('booking-cancelled', {
    booking,
    message: 'Booking cancelled successfully',
    title: 'Booking Cancelled',
  });
});
