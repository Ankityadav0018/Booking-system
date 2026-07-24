const User = require('../models/User.model');
const Room = require('../models/Room.model');
const Booking = require('../models/Booking.model');
const RentLedger = require('../models/RentLedger.model');
const MaintenanceRequest = require('../models/MaintenanceRequest.model');
const UtilityBill = require('../models/UtilityBill.model');
const bcrypt = require('bcryptjs');
const asyncHandler = require('../middleware/asyncHandler.middleware');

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

// Admin dashboard
exports.getDashboard = asyncHandler(async (req, res) => {
  const rooms = await Room.find();
  const totalBeds = rooms.length; // 1 booking = 1 room

  const activeLongTermBookings = await Booking.countDocuments({ 
    bookingType: 'long_term', 
    status: { $in: ['confirmed'] },
    actualMoveOutDate: { $exists: false }
  });

  const today = new Date();
  const activeShortStayBookings = await Booking.countDocuments({
    bookingType: 'short_stay',
    status: 'confirmed',
    checkInDate: { $lte: today },
    checkOutDate: { $gte: today }
  });

  const occupiedBeds = activeLongTermBookings + activeShortStayBookings;
  const vacantBeds = totalBeds - occupiedBeds;

  const rentLedgerRevenueAgg = await RentLedger.aggregate([
    { $match: { status: 'paid' } },
    { $group: { _id: null, total: { $sum: "$amountPaid" } } }
  ]);
  const rentRevenue = rentLedgerRevenueAgg.length ? rentLedgerRevenueAgg[0].total : 0;

  const shortStayRevenueAgg = await Booking.aggregate([
    { $match: { bookingType: 'short_stay', status: 'confirmed' } },
    { $group: { _id: null, total: { $sum: "$amount" } } }
  ]);
  const shortStayRevenue = shortStayRevenueAgg.length ? shortStayRevenueAgg[0].total : 0;

  const pendingKycList = await Booking.find({ 
    bookingType: 'long_term', 
    kycStatus: 'pending',
    status: { $in: ['pending', 'confirmed'] }
  }).populate('userId room').sort({ createdAt: -1 });

  const pendingMaintenance = await MaintenanceRequest.find({
    status: { $ne: 'resolved' }
  }).populate('tenantId roomId').sort({ raisedAt: -1 }).limit(10);

  const thirtyDaysFromNow = new Date();
  thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);

  const upcomingVacancies = await Booking.find({
    status: 'confirmed',
    $or: [
      { expectedMoveOutDate: { $lte: thirtyDaysFromNow, $gte: today } },
      { checkOutDate: { $lte: thirtyDaysFromNow, $gte: today } }
    ]
  }).populate('userId room').sort({ expectedMoveOutDate: 1, checkOutDate: 1 }).limit(10);

  const stats = {
    totalBeds,
    occupiedLongTerm: activeLongTermBookings,
    occupiedShortStay: activeShortStayBookings,
    vacantBeds,
    rentRevenue,
    shortStayRevenue,
  };
  
  res.render('admin/dashboard', {
    stats,
    pendingKycList,
    pendingMaintenance,
    upcomingVacancies,
    title: 'Admin Dashboard',
  });
});
// Get all rooms for management
exports.getAllRooms = asyncHandler(async (req, res) => {
  const rooms = await Room.find().sort({ name: 1 }).lean();
  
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
  const { name, capacity, price, status, amenities, description, image, pgType, sharingType, monthlyRent, securityDeposit, noticePeriodDays, landmarks, imageUrls, rentChangeReason } = req.body;
  const roomId = req.params.id;

  if (!name || !capacity || !price) {
    return res.redirect(`/admin/rooms/${roomId ? 'edit/' + roomId : 'new'}?error=Please fill all required fields`);
  }

  const amenitiesArray = amenities ? amenities.split(',').map(a => a.trim()).filter(a => a) : [];
  const landmarksArray = landmarks ? landmarks.split(',').map(l => l.trim()).filter(l => l) : [];

  // Handle multiple images: from URL fields + multer uploads
  let imagesArray = [];
  if (imageUrls) {
    const urlList = Array.isArray(imageUrls) ? imageUrls : [imageUrls];
    imagesArray = urlList.map(u => u.trim()).filter(u => u);
  }
  if (req.files && req.files.length > 0) {
    const uploadedPaths = req.files.map(f => f.path);
    imagesArray = imagesArray.concat(uploadedPaths);
  }

  const roomData = {
    name: name.trim(),
    capacity: parseInt(capacity),
    price: parseFloat(price),
    status: status || 'vacant',
    pgType: pgType || 'co-ed',
    sharingType: sharingType || 'single',
    monthlyRent: monthlyRent ? parseFloat(monthlyRent) : undefined,
    securityDeposit: securityDeposit ? parseFloat(securityDeposit) : undefined,
    noticePeriodDays: noticePeriodDays ? parseInt(noticePeriodDays) : 30,
    amenities: amenitiesArray,
    landmarks: landmarksArray,
    description: description ? description.trim() : '',
    image: imagesArray[0] || (image && image.trim()) || 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
    images: imagesArray,
  };

  if (roomId) {
    const existingRoom = await Room.findById(roomId);
    const updateData = { ...roomData };

    // Track rent history if monthly rent or deposit changed
    if (existingRoom && (
      (monthlyRent && parseFloat(monthlyRent) !== existingRoom.monthlyRent) ||
      (securityDeposit && parseFloat(securityDeposit) !== existingRoom.securityDeposit)
    )) {
      updateData.$push = {
        rentHistory: {
          changedBy: req.session.adminUsername || 'admin',
          changedAt: new Date(),
          oldMonthlyRent: existingRoom.monthlyRent,
          newMonthlyRent: monthlyRent ? parseFloat(monthlyRent) : existingRoom.monthlyRent,
          oldSecurityDeposit: existingRoom.securityDeposit,
          newSecurityDeposit: securityDeposit ? parseFloat(securityDeposit) : existingRoom.securityDeposit,
          reason: rentChangeReason || 'Not specified',
        }
      };
      delete updateData.rentHistory; // don't overwrite, use $push
    }

    await Room.findByIdAndUpdate(roomId, updateData);
    return res.redirect('/admin/rooms?success=Room updated successfully');
  } else {
    await Room.create(roomData);
    return res.redirect('/admin/rooms?success=Room created successfully');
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
  const users = await User.find().sort({ createdAt: -1 }).lean();
  res.render('admin/users', {
    users,
    title: 'Manage Users',
    query: req.query
  });
});

// Create Admin Profile
exports.createAdmin = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.redirect('/admin/users?error=All fields are required to create an admin');
  }
  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    return res.redirect('/admin/users?error=Email already exists in the system');
  }
  const hashedPassword = await bcrypt.hash(password, 10);
  await User.create({
    name,
    email: email.toLowerCase(),
    password: hashedPassword,
    role: 'admin'
  });
  res.redirect('/admin/users?success=Admin profile created successfully');
});

// Get Tenants
exports.getTenants = asyncHandler(async (req, res) => {
  const tenants = await Booking.find({ bookingType: 'long_term' })
    .populate('room', 'name image price monthlyRent')
    .populate('userId', 'name email phone')
    .sort({ checkInDate: -1 })
    .lean();

  res.render('admin/tenants', {
    tenants,
    title: 'PG Tenants',
  });
});

// Get Rent Ledger
exports.getRentLedger = asyncHandler(async (req, res) => {
  const ledgers = await RentLedger.find()
    .populate('tenantId', 'name email phone')
    .populate('roomId', 'name')
    .sort({ dueDate: 1 })
    .lean();

  res.render('admin/rent-ledger', {
    ledgers,
    title: 'Rent Ledger',
  });
});

// Pay Rent (Manual Override)
exports.payRent = asyncHandler(async (req, res) => {
  const ledgerId = req.params.id;
  const ledger = await RentLedger.findById(ledgerId);
  
  if (!ledger) {
    return res.status(404).json({ success: false, message: 'Ledger not found' });
  }

  ledger.status = 'paid';
  ledger.amountPaid = ledger.amountDue;
  ledger.paidDate = new Date();
  await ledger.save();

  res.redirect('/admin/rent-ledger');
});

// Get Maintenance Requests
exports.getMaintenanceRequests = asyncHandler(async (req, res) => {
  const requests = await MaintenanceRequest.find()
    .populate('tenantId')
    .populate('roomId')
    .sort({ raisedAt: -1 });

  res.render('admin/maintenance', {
    requests,
    title: 'Maintenance Requests',
  });
});

// Update Maintenance Status
exports.updateMaintenanceStatus = asyncHandler(async (req, res) => {
  const requestId = req.params.id;
  const { status } = req.body;
  const request = await MaintenanceRequest.findById(requestId);
  
  if (!request) {
    return res.status(404).json({ success: false, message: 'Request not found' });
  }

  request.status = status;
  if (status === 'resolved' && !request.resolvedAt) {
    request.resolvedAt = new Date();
  }
  await request.save();

  res.redirect('/admin/maintenance');
});

// Get Utility Bills
exports.getUtilities = asyncHandler(async (req, res) => {
  const bills = await UtilityBill.find().populate('roomId').populate('uploadedBy').sort({ billingMonth: -1 });
  const rooms = await Room.find({ status: { $ne: 'vacant' } }); // Rooms with active tenants

  res.render('admin/utilities', {
    bills,
    rooms,
    title: 'Utility Billing',
  });
});

// Upload Utility Bill
exports.uploadUtilityBill = asyncHandler(async (req, res) => {
  const { roomId, billType, billingMonth, totalAmount } = req.body;
  
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'Please upload a bill file' });
  }

  const bill = await UtilityBill.create({
    roomId,
    billType,
    billingMonth: new Date(billingMonth),
    totalAmount,
    billFile: req.file.path,
    uploadedBy: req.session.userId,
    status: 'processed'
  });

  // Split bill among active long-term tenants in this room
  const activeBookings = await Booking.find({
    room: roomId,
    bookingType: 'long_term',
    status: { $in: ['pending', 'confirmed'] }
  });

  if (activeBookings.length > 0) {
    const splitAmount = totalAmount / activeBookings.length;
    
    // Create rent ledger entries for each tenant for the utility bill
    for (const booking of activeBookings) {
      // Calculate 10th of the current month
      const today = new Date();
      const tenthOfThisMonth = new Date(today.getFullYear(), today.getMonth(), 10, 23, 59, 59);
      
      // If today is past the 10th, due date becomes 10th of next month to give them time,
      // or we can strictly set it to 10th of next month if generated late.
      // But user requested: "bill payment last date is 10 of every month".
      const dueDate = new Date(bill.billingMonth.getFullYear(), bill.billingMonth.getMonth() + 1, 10, 23, 59, 59);

      await RentLedger.create({
        tenantId: booking.userId,
        roomId: roomId,
        month: bill.billingMonth,
        ledgerType: 'utility',
        amountDue: splitAmount,
        dueDate: dueDate,
        status: 'pending'
      });
    }
  }

  res.redirect('/admin/utilities');
});

// KYC Approval
exports.approveKyc = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) return res.status(404).send('Booking not found');

  booking.kycStatus = 'verified';
  await booking.save();

  // Optionally update User.model.js if it tracks global KYC status
  await User.findByIdAndUpdate(booking.userId, { 
    $set: { kycVerified: true } 
  });

  res.redirect('/admin/dashboard');
});

exports.rejectKyc = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) return res.status(404).send('Booking not found');

  booking.kycStatus = 'rejected';
  await booking.save();

  res.redirect('/admin/dashboard');
});

// Get Rent History for a Room
exports.getRentHistory = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id);
  if (!room) return res.status(404).render('error', { error: { status: 404, message: 'Room not found' }, title: 'Error' });

  res.render('admin/rent-history', {
    room,
    history: room.rentHistory || [],
    title: `Rent History — ${room.name}`,
  });
});

