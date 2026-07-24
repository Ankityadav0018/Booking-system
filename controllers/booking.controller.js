const Booking = require('../models/Booking.model');
const Room = require('../models/Room.model');
const asyncHandler = require('../middleware/asyncHandler.middleware');

// Create a new booking
exports.createBooking = asyncHandler(async (req, res) => {
  const { name, email, phone, checkInDate, checkOutDate, date, bookingType, memberName, memberRelation, memberIdNumber, emergencyContactName, emergencyContactPhone } = req.body;
  const roomId = req.params.id;
  const userId = req.session.userId;
  const isLongTerm = bookingType === 'long_term';

  // Check if room exists and is available
  const room = await Room.findById(roomId);
  if (!room) {
    return res.status(404).render('error', {
      error: { status: 404, message: 'Room not found' },
    });
  }

  let bookingCheckIn, bookingCheckOut, bookingDate;
  
  if (checkInDate) {
    bookingCheckIn = new Date(checkInDate);
    bookingCheckIn.setHours(0, 0, 0, 0);
    bookingDate = bookingCheckIn;

    // Both Long Term and Short Stay now require check-out dates
    if (!checkOutDate) {
      return res.status(400).render('error', {
        error: { status: 400, message: 'Please provide a check-out date' },
      });
    }
    
    bookingCheckOut = new Date(checkOutDate);
    bookingCheckOut.setHours(0, 0, 0, 0);
    
    if (bookingCheckOut < bookingCheckIn) {
      return res.status(400).render('error', {
        error: { status: 400, message: 'Check-out date cannot be before check-in date' },
      });
    }

    // Treat same-day booking as 1 night (checkout next day)
    if (bookingCheckOut.getTime() === bookingCheckIn.getTime()) {
      bookingCheckOut.setDate(bookingCheckOut.getDate() + 1);
    }

    // Check for overlapping bookings (date range overlap)
    // Applies to both short stay and long term now that both have check-out dates
    const overlappingBooking = await Booking.findOne({
      room: roomId,
      status: { $in: ['confirmed', 'pending'] },
      $or: [
        {
          checkInDate: { $lte: bookingCheckOut },
          checkOutDate: { $gte: bookingCheckIn }
        },
        { // Existing legacy long-term booking that has no checkout date but started before our checkout
          bookingType: 'long_term',
          checkOutDate: { $exists: false },
          checkInDate: { $lt: bookingCheckOut }
        }
      ]
    });

    if (overlappingBooking) {
      return res.status(400).render('error', {
        error: { status: 400, message: 'Room is already booked for the selected date range.' },
      });
    }
  } else {
    return res.status(400).render('error', {
      error: { status: 400, message: 'Please provide a check-in/move-in date' },
    });
  }

  // Calculate amount
  let totalAmount = 0;
  if (isLongTerm) {
    // For long term, amount is security deposit + 1st month rent (fallback to room price * 30 if missing)
    const deposit = room.securityDeposit || 0;
    const rent = room.monthlyRent || (room.price * 30) || 3000;
    totalAmount = deposit + rent;
  } else {
    // Short stay amount
    let nights = Math.ceil((bookingCheckOut - bookingCheckIn) / (1000 * 60 * 60 * 24));
    if (nights === 0) nights = 1; // Same-day stay counts as 1 night
    totalAmount = nights * (room.price || 100);
  }

  // Build KYC Members Array
  let kycMembers = [];
  if (memberName) {
    const names = Array.isArray(memberName) ? memberName : [memberName];
    const relations = Array.isArray(memberRelation) ? memberRelation : [memberRelation];
    const idNumbers = Array.isArray(memberIdNumber) ? memberIdNumber : [memberIdNumber];
    
    for (let i = 0; i < names.length; i++) {
      let fileUrl = '';
      if (req.files && req.files.length > i) {
        fileUrl = req.files[i].path;
      }
      kycMembers.push({
        name: names[i] || '',
        relation: relations[i] || 'self',
        idNumber: idNumbers[i] || '',
        idFile: fileUrl
      });
    }
  }

  // Create booking
  const booking = await Booking.create({
    user: name || req.session.userName,
    email: email || req.session.userEmail || undefined,
    phone: phone || undefined,
    userId: userId,
    room: roomId,
    date: bookingDate,
    checkInDate: bookingCheckIn,
    checkOutDate: bookingCheckOut,
    bookingType: isLongTerm ? 'long_term' : 'short_stay',
    kycMembers: kycMembers,
    kycStatus: isLongTerm ? 'pending' : 'approved',
    status: 'pending',
    amount: totalAmount,
    emergencyContactName: isLongTerm ? emergencyContactName : undefined,
    emergencyContactPhone: isLongTerm ? emergencyContactPhone : undefined,
  });

  if (isLongTerm) {
    // Redirect to digital agreement page before payment
    res.redirect(`/agreement/${booking._id}`);
  } else {
    res.redirect(`/payment/${booking._id}`);
  }
});

// Render agreement page for long-term bookings
exports.getAgreementPage = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id).populate('room');
  
  if (!booking) {
    return res.status(404).render('error', {
      error: { status: 404, message: 'Booking not found' },
    });
  }

  if (booking.bookingType !== 'long_term') {
    return res.redirect(`/payment/${booking._id}`);
  }

  res.render('agreement', {
    title: 'Rental Agreement',
    booking,
    room: booking.room,
    ...req.session
  });
});

// Accept agreement
exports.acceptAgreement = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  
  if (!booking) {
    return res.status(404).render('error', {
      error: { status: 404, message: 'Booking not found' },
    });
  }

  booking.agreementAccepted = true;
  await booking.save();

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
  
  // Get user's bookings — .lean() returns plain JS objects, skipping Mongoose
  // document hydration. For a render-only list this saves meaningful overhead.
  const bookings = await Booking.find(query)
    .populate('room', 'name image price monthlyRent sharingType pgType')
    .sort({ date: -1, createdAt: -1 })
    .lean()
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
  
  // Replace 4 sequential countDocuments + 1 aggregate with a single $facet
  // pipeline — one round-trip to MongoDB instead of five.
  const [statsResult] = await Booking.aggregate([
    {
      $facet: {
        total:     [{ $count: 'n' }],
        confirmed: [{ $match: { status: 'confirmed' } }, { $count: 'n' }],
        pending:   [{ $match: { status: 'pending' } }, { $count: 'n' }],
        cancelled: [{ $match: { status: 'cancelled' } }, { $count: 'n' }],
        revenue:   [
          { $match: { status: 'confirmed' } },
          { $group: { _id: null, total: { $sum: { $ifNull: ['$amount', 0] } } } },
        ],
      },
    },
  ]);

  const stats = {
    total:        statsResult.total[0]?.n     || 0,
    confirmed:    statsResult.confirmed[0]?.n || 0,
    pending:      statsResult.pending[0]?.n   || 0,
    cancelled:    statsResult.cancelled[0]?.n || 0,
    totalRevenue: statsResult.revenue[0]?.total || 0,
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
  
  if (booking.paymentStatus === 'paid') {
    booking.refundStatus = 'pending';
    booking.refundAmount = booking.amount;
    booking.refundReason = 'User cancelled booking';
    booking.paymentStatus = 'refund_pending';
  }
  
  await booking.save();

  // Update room status if needed (only for short stay currently occupying)
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (booking.bookingType === 'short_stay' && booking.checkInDate <= today && booking.checkOutDate >= today) {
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
