const User = require('../models/user');
const Room = require('../models/room');
const Booking = require('../models/booking');
const asyncHandler = require('../middleware/asyncHandler');

// Admin credentials (in production, store in database with hashed passwords)
// Default admin credentials - CHANGE THESE IN PRODUCTION!
const ADMIN_CREDENTIALS = {
  username: process.env.ADMIN_USERNAME || 'admin',
  password: process.env.ADMIN_PASSWORD || 'admin123', // Change this!
};

// Admin login page
exports.getLogin = asyncHandler(async (req, res) => {
  // If already logged in, redirect to dashboard
  if (req.session && req.session.isAdmin) {
    return res.redirect('/admin/dashboard');
  }
  
  res.render('admin/login', {
    title: 'Admin Login',
    error: req.query.error || null,
  });
});

// Admin login process
exports.postLogin = asyncHandler(async (req, res) => {
  const { username, password } = req.body;
  
  // Validate input
  if (!username || !password) {
    return res.redirect('/admin/login?error=Please enter both username and password');
  }
  
  // Check credentials
  if (username === ADMIN_CREDENTIALS.username && password === ADMIN_CREDENTIALS.password) {
    // Set admin session
    req.session.isAdmin = true;
    req.session.adminUsername = username;
    req.session.loginTime = new Date();
    
    // Redirect to admin dashboard
    return res.redirect('/admin/dashboard');
  }
  
  // Invalid credentials
  res.redirect('/admin/login?error=Invalid username or password');
});

// Admin logout
exports.logout = asyncHandler(async (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Session destroy error:', err);
    }
    res.redirect('/admin/login');
  });
});

// Admin dashboard (redirects to bookings)
exports.getDashboard = asyncHandler(async (req, res) => {
  res.redirect('/admin/bookings');
});

// Admin management page
exports.getManagement = asyncHandler(async (req, res) => {
  const stats = {
    totalUsers: await User.countDocuments({ role: 'customer' }),
    totalRooms: await Room.countDocuments(),
    totalBookings: await Booking.countDocuments(),
    activeBookings: await Booking.countDocuments({ status: { $in: ['confirmed', 'pending'] } }),
  };
  
  res.render('admin/management', {
    stats,
    title: 'Admin Management',
  });
});

// Get all rooms for management
exports.getAllRooms = asyncHandler(async (req, res) => {
  const rooms = await Room.find().sort({ name: 1 });
  
  res.render('admin/rooms', {
    rooms,
    title: 'Manage Rooms',
  });
});

// Get room for editing
exports.getEditRoom = asyncHandler(async (req, res) => {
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
  
  res.render('admin/edit-room', {
    room,
    title: 'Edit Room',
  });
});

// Create new room
exports.getCreateRoom = asyncHandler(async (req, res) => {
  res.render('admin/edit-room', {
    room: null,
    title: 'Add New Room',
  });
});

// Save room (create or update)
exports.saveRoom = asyncHandler(async (req, res) => {
  const { name, capacity, price, status, amenities, description, image } = req.body;
  const roomId = req.params.id;
  
  // Validate required fields
  if (!name || !capacity || !price) {
    return res.redirect(`/admin/rooms/${roomId ? 'edit/' + roomId : 'new'}?error=Please fill all required fields`);
  }
  
  // Parse amenities (comma-separated string)
  const amenitiesArray = amenities ? amenities.split(',').map(a => a.trim()).filter(a => a) : [];
  
  const roomData = {
    name: name.trim(),
    capacity: parseInt(capacity),
    price: parseFloat(price),
    status: status || 'vacant',
    amenities: amenitiesArray,
    description: description ? description.trim() : '',
    image: image && image.trim() ? image.trim() : 'https://via.placeholder.com/400x300?text=Room+Image',
  };
  
  if (roomId) {
    // Update existing room
    await Room.findByIdAndUpdate(roomId, roomData);
    return res.redirect('/admin/rooms?success=Room updated successfully');
  } else {
    // Create new room
    await Room.create(roomData);
    return res.redirect('/admin/rooms?success=Room created successfully');
  }
});

// Get room for editing
exports.getEditRoom = asyncHandler(async (req, res) => {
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
  
  res.render('admin/edit-room', {
    room,
    title: 'Edit Room',
  });
});

// Create new room
exports.getCreateRoom = asyncHandler(async (req, res) => {
  res.render('admin/edit-room', {
    room: null,
    title: 'Add New Room',
  });
});

// Save room (create or update)
exports.saveRoom = asyncHandler(async (req, res) => {
  const { name, capacity, price, status, description, image, amenities } = req.body;
  const roomId = req.params.id;
  
  // Parse amenities (comma-separated string)
  const amenitiesArray = amenities ? amenities.split(',').map(a => a.trim()).filter(a => a) : [];
  
  const roomData = {
    name,
    capacity: parseInt(capacity),
    price: parseFloat(price),
    status: status || 'vacant',
    description: description || '',
    image: image || 'https://via.placeholder.com/400x300?text=Room+Image',
    amenities: amenitiesArray,
  };
  
  if (roomId) {
    // Update existing room
    await Room.findByIdAndUpdate(roomId, roomData);
    res.redirect('/admin/rooms?success=Room updated successfully');
  } else {
    // Create new room
    await Room.create(roomData);
    res.redirect('/admin/rooms?success=Room created successfully');
  }
});

// Delete room
exports.deleteRoom = asyncHandler(async (req, res) => {
  const roomId = req.params.id;
  
  // Check if room has active bookings
  const activeBookings = await Booking.countDocuments({
    room: roomId,
    status: { $in: ['confirmed', 'pending'] },
  });
  
  if (activeBookings > 0) {
    return res.json({ 
      success: false, 
      message: `Cannot delete room. It has ${activeBookings} active booking(s).` 
    });
  }
  
  await Room.findByIdAndDelete(roomId);
  res.json({ success: true, message: 'Room deleted successfully' });
});

// Delete booking
exports.deleteBooking = asyncHandler(async (req, res) => {
  const bookingId = req.params.id;
  await Booking.findByIdAndDelete(bookingId);
  res.json({ success: true, message: 'Booking deleted successfully' });
});

// Delete user
exports.deleteUser = asyncHandler(async (req, res) => {
  const userId = req.params.id;
  
  // Check if user has bookings
  const userBookings = await Booking.countDocuments({ userId: userId });
  
  if (userBookings > 0) {
    // Deactivate user instead of deleting
    await User.findByIdAndUpdate(userId, { isActive: false });
    return res.json({ success: true, message: 'User deactivated (has bookings)' });
  }
  
  await User.findByIdAndDelete(userId);
  res.json({ success: true, message: 'User deleted successfully' });
});

// Get all users
exports.getAllUsers = asyncHandler(async (req, res) => {
  const users = await User.find({ role: 'customer' })
    .sort({ createdAt: -1 })
    .limit(100);
  
  res.render('admin/users', {
    users,
    title: 'Manage Users',
  });
});
