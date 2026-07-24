const Room = require('../models/Room.model');
const Booking = require('../models/Booking.model');
const Wishlist = require('../models/Wishlist.model');
const asyncHandler = require('../middleware/asyncHandler.middleware');

// Get all rooms with advanced filters
exports.getAllRooms = asyncHandler(async (req, res) => {
  const { pgType, sharingType, minPrice, maxPrice, amenities, availability, search } = req.query;
  const filter = {};

  if (pgType && pgType.toLowerCase() !== 'any' && pgType !== 'all') {
    filter.pgType = pgType;
  }
  if (sharingType && sharingType.toLowerCase() !== 'any' && sharingType !== 'all') {
    filter.sharingType = sharingType;
  }
  if (minPrice || maxPrice) {
    filter.$or = [];
    const priceFilter = {};
    if (minPrice) priceFilter.$gte = parseFloat(minPrice);
    if (maxPrice) priceFilter.$lte = parseFloat(maxPrice);
    filter.$or = [
      { price: priceFilter },
      { monthlyRent: priceFilter }
    ];
  }
  if (amenities) {
    const amArr = Array.isArray(amenities) ? amenities : [amenities];
    filter.amenities = { $all: amArr };
  }
  if (availability === 'long_term') {
    filter.monthlyRent = { $exists: true, $gt: 0 };
  } else if (availability === 'short_stay') {
    filter.price = { $exists: true, $gt: 0 };
  }
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
      { landmarks: { $elemMatch: { $regex: search, $options: 'i' } } }
    ];
  }

  // .lean() returns plain JS objects instead of full Mongoose documents.
  // Since we only render the list (no save/validation needed), this cuts
  // per-document hydration overhead significantly on large room sets.
  const rooms = await Room.find(filter).sort({ name: 1 }).lean();

  // Fetch user's wishlist to mark rooms
  let wishlistedIds = [];
  if (req.session && req.session.userId) {
    const wishItems = await Wishlist.find({ userId: req.session.userId }, 'roomId').lean();
    wishlistedIds = wishItems.map(w => w.roomId.toString());
  }

  // Set the virtual
  rooms.forEach(r => {
    r.isWishlisted = wishlistedIds.includes(r._id.toString());
  });

  res.render('index', {
    rooms,
    wishlistedIds,
    title: 'Available Rooms',
    query: req.query
  });
});


// Get room details for the public room-detail page
exports.getRoomDetails = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id);
  
  if (!room) {
    return res.status(404).render('error', {
      error: { status: 404, message: 'Room not found' },
    });
  }

  let reviews = [];
  try {
    const Review = require('../models/Review.model');
    reviews = await Review.find({ roomId: room._id, isVisible: true }).populate('userId', 'name').sort({ createdAt: -1 });
  } catch (err) {
    console.error('Error fetching reviews:', err);
  }

  res.render('room-detail', {
    room,
    reviews,
    title: room.name + ' - Details',
    metaDescription: room.description ? room.description.substring(0, 150) : 'View room details, amenities, and availability.'
  });
});

// Get room by ID (for booking page)
exports.getRoomById = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id);
  
  if (!room) {
    return res.status(404).render('error', {
      error: {
        status: 404,
        message: 'Room not found',
      },
      title: 'Error',
    });
  }

  let activeBooking = null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  // Find any active booking for the room (either short-stay that covers today, or long-term that started before/on today)
  activeBooking = await Booking.findOne({
    room: room._id,
    status: { $in: ['confirmed', 'pending'] },
    $or: [
      { checkInDate: { $lte: now }, checkOutDate: { $gt: now } },
      { bookingType: 'long_term', checkInDate: { $lte: now } }
    ]
  }).populate('room').populate('userId'); // Populate user details if needed for display

  // If there's an active booking, the room is not available for new bookings for the current period.
  // The user should see the active booking details instead of the booking form.
  if (activeBooking) {
    return res.render('book', {
      room,
      activeBooking,
      title: `Room ${room.name} - Occupied`,
      isAvailable: false, // Explicitly set to false when occupied by an active booking
      availabilityMessage: `This room is currently occupied until ${activeBooking.checkOutDate.toLocaleDateString()}.`,
    });
  }

  // If no active booking, proceed with date-specific availability check for new bookings
  
  // Get selected date from query (if provided)
  let selectedDate = null;
  let selectedDateString = null;
  
  if (req.query.date) {
    // Use the date string directly (format: YYYY-MM-DD)
    // Validate the date format
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (dateRegex.test(req.query.date)) {
      selectedDateString = req.query.date;
      
      // Parse the date string to create a Date object for comparison
      const dateParts = req.query.date.split('-');
      if (dateParts.length === 3) {
        // Create date in local timezone to avoid timezone issues
        selectedDate = new Date(parseInt(dateParts[0]), parseInt(dateParts[1]) - 1, parseInt(dateParts[2]));
        selectedDate.setHours(0, 0, 0, 0);
      }
    }
  }
  
  // Check if room is available for the selected date
  let isAvailable = room.status === 'vacant';
  let availabilityMessage = '';
  
  if (selectedDate) {
    // Create date range for the selected date (start and end of day in UTC)
    const startOfDay = new Date(selectedDate);
    startOfDay.setUTCHours(0, 0, 0, 0);
    
    const endOfDay = new Date(selectedDate);
    endOfDay.setUTCHours(23, 59, 59, 999);
    
    // Check for existing bookings on this exact date
    const existingBooking = await Booking.findOne({
      room: room._id,
      $or: [
        { date: { $gte: startOfDay, $lte: endOfDay } },
        { checkInDate: { $lte: endOfDay }, checkOutDate: { $gt: startOfDay } },
        { bookingType: 'long_term', checkInDate: { $lte: endOfDay } }
      ],
      status: { $in: ['confirmed', 'pending'] },
    });

    if (existingBooking) {
      isAvailable = false;
      availabilityMessage = '❌ This room is already booked for the selected date. Please choose another date.';
    } else if (room.status === 'vacant') {
      isAvailable = true;
      availabilityMessage = '✅ Room is available for this date. You can proceed with booking.';
    } else {
      isAvailable = false;
      availabilityMessage = `❌ Room is currently ${room.status}. Please check back later.`;
    }
  } else {
    // Check general availability (any future bookings)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const existingBooking = await Booking.findOne({
      room: room._id,
      date: { $gte: today },
      status: { $in: ['confirmed', 'pending'] },
    });

    if (existingBooking) {
      availabilityMessage = 'ℹ️ Room has upcoming bookings. Please select a date to check specific availability.';
      // Still allow booking if room status is vacant
      isAvailable = room.status === 'vacant';
    } else if (room.status === 'vacant') {
      isAvailable = true;
      availabilityMessage = '✅ Room is available. Please select a date to proceed.';
    } else {
      isAvailable = false;
      availabilityMessage = `❌ Room is currently ${room.status}.`;
    }
  }

  res.render('book', {
    room,
    isAvailable: isAvailable || false,
    availabilityMessage: availabilityMessage,
    selectedDate: selectedDateString,
    title: `Book ${room.name}`,
  });
});

// Get booked dates for a room (API endpoint)
exports.getBookedDates = asyncHandler(async (req, res) => {
  try {
    const roomId = req.params.id;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Get all confirmed and pending bookings for this room
    const bookings = await Booking.find({
      room: roomId,
      status: { $in: ['confirmed', 'pending'] },
      $or: [
        { checkInDate: { $gte: today } },
        { checkOutDate: { $gte: today } },
        { date: { $gte: today } }, // Fallback for old bookings
        { bookingType: 'long_term' } // Long term bookings are relevant regardless of start date if they are still active
      ]
    }).select('checkInDate checkOutDate date bookingType expectedMoveOutDate');
    
    // Extract all dates in the booked ranges
    const bookedDates = new Set();
    
    bookings.forEach(booking => {
      if (booking.bookingType === 'long_term') {
        const checkIn = new Date(booking.checkInDate);
        checkIn.setHours(0, 0, 0, 0);
        
        // For long term bookings, block dates from check-in up to a year in the future (or expected move out)
        const blockUntil = booking.expectedMoveOutDate ? new Date(booking.expectedMoveOutDate) : new Date(today.getFullYear() + 2, today.getMonth(), today.getDate());
        blockUntil.setHours(0, 0, 0, 0);

        for (let d = new Date(Math.max(checkIn, today)); d <= blockUntil; d.setDate(d.getDate() + 1)) {
          bookedDates.add(d.toISOString().split('T')[0]);
        }
      } else if (booking.checkInDate && booking.checkOutDate) {
        // Date range booking
        const checkIn = new Date(booking.checkInDate);
        const checkOut = new Date(booking.checkOutDate);
        checkIn.setHours(0, 0, 0, 0);
        checkOut.setHours(0, 0, 0, 0);
        
        // Add all dates in the range (excluding check-out date)
        for (let d = new Date(checkIn); d < checkOut; d.setDate(d.getDate() + 1)) {
          bookedDates.add(d.toISOString().split('T')[0]);
        }
      } else if (booking.date) {
        // Single date booking (backward compatibility)
        const date = new Date(booking.date);
        date.setHours(0, 0, 0, 0);
        bookedDates.add(date.toISOString().split('T')[0]);
      }
    });
    
    res.json({ bookedDates: Array.from(bookedDates).sort() });
  } catch (error) {
    console.error('Error fetching booked dates:', error);
    res.status(500).json({ error: 'Error fetching booked dates' });
  }
});

// API endpoint to get vacancy windows for a room
exports.getVacancyWindows = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id);
  if (!room) {
    return res.status(404).json({ message: 'Room not found' });
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const bookings = await Booking.find({
    room: room._id,
    status: 'confirmed',
    $or: [
      { checkOutDate: { $gte: today } },
      { expectedMoveOutDate: { $gte: today } },
      { bookingType: 'long_term', checkOutDate: null, expectedMoveOutDate: null }
    ]
  }).sort({ checkInDate: 1 });

  // Simplified vacancy logic: return an array of booked ranges so frontend can block them
  const bookedRanges = bookings.map(b => ({
    start: b.checkInDate,
    end: b.expectedMoveOutDate || b.checkOutDate || new Date('2099-12-31')
  }));

  res.json({
    roomId: room._id,
    bookedRanges
  });
});

// Seed rooms (development only)
exports.seedRooms = asyncHandler(async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({ message: 'Not allowed in production' });
  }

  // Clear existing rooms
  await Room.deleteMany({});
  
  const rooms = await Room.insertMany([
    { name: 'Room 101', status: 'vacant', capacity: 2, pgType: 'male', sharingType: 'double', amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1000, image: 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=400&h=300&fit=crop' },
    { name: 'Room 102', status: 'vacant', capacity: 3, pgType: 'female', sharingType: 'triple', amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1400, image: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?w=400&h=300&fit=crop' },
    { name: 'Room 103', status: 'vacant', capacity: 2, pgType: 'co-ed', sharingType: 'double', amenities: ['WiFi', 'TV', 'AC','Balcony','Fridge','Gyser'], price: 1200, image: 'https://images.unsplash.com/photo-1566665797739-1674de7a421a?w=400&h=300&fit=crop' },
    { name: 'Room 104', status: 'vacant', capacity: 2, pgType: 'male', sharingType: 'single', amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1400, image: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=400&h=300&fit=crop' },
    { name: 'Room 105', status: 'vacant', capacity: 2, pgType: 'female', sharingType: 'double', amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1400, image: 'https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?w=400&h=300&fit=crop' },
    { name: 'Room 106', status: 'vacant', capacity: 2, pgType: 'male', sharingType: 'double', amenities: ['WiFi', 'TV', 'AC','Balcony','Fridge','Gyser'], price: 1500, image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=400&h=300&fit=crop' },
    { name: 'Room 107', status: 'vacant', capacity: 2, pgType: 'female', sharingType: 'single', amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1400, image: 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=400&h=300&fit=crop' },
    { name: 'Room 108', status: 'vacant', capacity: 2, pgType: 'co-ed', sharingType: 'double', amenities: ['WiFi', 'TV', 'AC','Balcony','Fridge','Gyser'], price: 1500, image: 'https://images.unsplash.com/photo-1595576508896-5e3b3c3b8b3b?w=400&h=300&fit=crop' },
    { name: 'Room 201', status: 'vacant', capacity: 6, pgType: 'male', sharingType: 'dorm', amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1000, image: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?w=400&h=300&fit=crop' },
    { name: 'Room 202', status: 'vacant', capacity: 2, pgType: 'female', sharingType: 'double', amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1400, image: 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=400&h=300&fit=crop' },
    { name: 'Room 203', status: 'vacant', capacity: 2, pgType: 'male', sharingType: 'single', amenities: ['WiFi', 'TV', 'AC','Balcony','Fridge','Gyser'], price: 1500, image: 'https://images.unsplash.com/photo-1566665797739-1674de7a421a?w=400&h=300&fit=crop' },
    { name: 'Room 204', status: 'vacant', capacity: 2, pgType: 'co-ed', sharingType: 'double', amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1400, image: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=400&h=300&fit=crop' },
    { name: 'Room 205', status: 'vacant', capacity: 2, pgType: 'female', sharingType: 'single', amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1400, image: 'https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?w=400&h=300&fit=crop' },
    { name: 'Room 206', status: 'vacant', capacity: 2, pgType: 'male', sharingType: 'double', amenities: ['WiFi', 'TV', 'AC','Balcony','Fridge','Gyser'], price: 1500, image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=400&h=300&fit=crop' },
    { name: 'Room 207', status: 'vacant', capacity: 2, pgType: 'co-ed', sharingType: 'single', amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1400, image: 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=400&h=300&fit=crop' },
    { name: 'Room 208', status: 'vacant', capacity: 2, pgType: 'female', sharingType: 'double', amenities: ['WiFi', 'TV', 'AC','Balcony','Fridge','Gyser'], price: 1500, image: 'https://images.unsplash.com/photo-1595576508896-5e3b3c3b8b3b?w=400&h=300&fit=crop' },
    { name: 'Room 301', status: 'vacant', capacity: 2, pgType: 'male', sharingType: 'single', amenities: ['WiFi', 'TV', 'AC','Balcony','Fridge','Gyser'], price: 1500, image: 'https://images.unsplash.com/photo-1595576508896-5e3b3c3b8b3b?w=400&h=300&fit=crop' },
    { name: 'Room 302', status: 'vacant', capacity: 2, pgType: 'co-ed', sharingType: 'double', amenities: ['WiFi', 'TV', 'AC','Balcony','Fridge','Gyser'], price: 1500, image: 'https://images.unsplash.com/photo-1595576508896-5e3b3c3b8b3b?w=400&h=300&fit=crop' },
  ]);

  res.json({
    message: 'Rooms seeded successfully',
    count: rooms.length,
  });
});

