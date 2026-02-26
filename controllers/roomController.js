const Room = require('../models/room');
const Booking = require('../models/booking');
const asyncHandler = require('../middleware/asyncHandler');

// Get all rooms
exports.getAllRooms = asyncHandler(async (req, res) => {
  const rooms = await Room.find().sort({ name: 1 });
  res.render('index', {
    rooms,
    title: 'Available Rooms',
  });
});

// Get room by ID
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

  // Find any active booking for the room
  activeBooking = await Booking.findOne({
    room: room._id,
    status: { $in: ['confirmed', 'pending'] },
    checkInDate: { $lte: now }, // Booking started or starts today
    checkOutDate: { $gt: now }, // Booking ends in the future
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
      date: {
        $gte: startOfDay,
        $lte: endOfDay
      },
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
        { date: { $gte: today } } // Fallback for old bookings
      ]
    }).select('checkInDate checkOutDate date');
    
    // Extract all dates in the booked ranges
    const bookedDates = new Set();
    
    bookings.forEach(booking => {
      if (booking.checkInDate && booking.checkOutDate) {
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

// Seed rooms (development only)
exports.seedRooms = asyncHandler(async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({ message: 'Not allowed in production' });
  }

  // Clear existing rooms
  await Room.deleteMany({});
  
  const rooms = await Room.insertMany([
    { name: 'Room 101', status: 'vacant', capacity: 2, amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1000, image: 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=400&h=300&fit=crop' },
    { name: 'Room 102', status: 'vacant', capacity: 3, amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1400, image: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?w=400&h=300&fit=crop' },
    { name: 'Room 103', status: 'vacant', capacity: 2, amenities: ['WiFi', 'TV', 'AC','Balcony','Fridge','Gyser'], price: 1200, image: 'https://images.unsplash.com/photo-1566665797739-1674de7a421a?w=400&h=300&fit=crop' },
    { name: 'Room 104', status: 'vacant', capacity: 2, amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1400, image: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=400&h=300&fit=crop' },
    { name: 'Room 105', status: 'vacant', capacity: 2, amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1400, image: 'https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?w=400&h=300&fit=crop' },
    { name: 'Room 106', status: 'vacant', capacity: 2, amenities: ['WiFi', 'TV', 'AC','Balcony','Fridge','Gyser'], price: 1500, image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=400&h=300&fit=crop' },
    { name: 'Room 107', status: 'vacant', capacity: 2, amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1400, image: 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=400&h=300&fit=crop' },
    { name: 'Room 108', status: 'vacant', capacity: 2, amenities: ['WiFi', 'TV', 'AC','Balcony','Fridge','Gyser'], price: 1500, image: 'https://images.unsplash.com/photo-1595576508896-5e3b3c3b8b3b?w=400&h=300&fit=crop' },
    { name: 'Room 201', status: 'vacant', capacity: 6, amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1000, image: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?w=400&h=300&fit=crop' },
    { name: 'Room 202', status: 'vacant', capacity: 2, amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1400, image: 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=400&h=300&fit=crop' },
    { name: 'Room 203', status: 'vacant', capacity: 2, amenities: ['WiFi', 'TV', 'AC','Balcony','Fridge','Gyser'], price: 1500, image: 'https://images.unsplash.com/photo-1566665797739-1674de7a421a?w=400&h=300&fit=crop' },
    { name: 'Room 204', status: 'vacant', capacity: 2, amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1400, image: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=400&h=300&fit=crop' },
    { name: 'Room 205', status: 'vacant', capacity: 2, amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1400, image: 'https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?w=400&h=300&fit=crop' },
    { name: 'Room 206', status: 'vacant', capacity: 2, amenities: ['WiFi', 'TV', 'AC','Balcony','Fridge','Gyser'], price: 1500, image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=400&h=300&fit=crop' },
    { name: 'Room 207', status: 'vacant', capacity: 2, amenities: ['WiFi', 'TV', 'AC','Fridge','Gyser'], price: 1400, image: 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=400&h=300&fit=crop' },
    { name: 'Room 208', status: 'vacant', capacity: 2, amenities: ['WiFi', 'TV', 'AC','Balcony','Fridge','Gyser'], price: 1500, image: 'https://images.unsplash.com/photo-1595576508896-5e3b3c3b8b3b?w=400&h=300&fit=crop' },
    { name: 'Room 301', status: 'vacant', capacity: 2, amenities: ['WiFi', 'TV', 'AC','Balcony','Fridge','Gyser'], price: 1500, image: 'https://images.unsplash.com/photo-1595576508896-5e3b3c3b8b3b?w=400&h=300&fit=crop' },
    { name: 'Room 302', status: 'vacant', capacity: 2, amenities: ['WiFi', 'TV', 'AC','Balcony','Fridge','Gyser'], price: 1500, image: 'https://images.unsplash.com/photo-1595576508896-5e3b3c3b8b3b?w=400&h=300&fit=crop' },
  ]);

  res.json({
    message: 'Rooms seeded successfully',
    count: rooms.length,
  });
});

