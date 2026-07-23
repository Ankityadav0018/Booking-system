const Booking = require('../models/Booking.model');
const RentLedger = require('../models/RentLedger.model');
const MaintenanceRequest = require('../models/MaintenanceRequest.model');
const asyncHandler = require('../middleware/asyncHandler.middleware');

exports.getTenantDashboard = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  // Find active long-term booking for this user
  const activeBooking = await Booking.findOne({
    userId: userId,
    bookingType: 'long_term',
    status: { $in: ['pending', 'confirmed'] }
  }).populate('room');

  if (!activeBooking) {
    return res.redirect('/bookings'); // Fallback if they are not a tenant
  }

  // --- Apply Late Penalties ---
  const today = new Date();
  const pendingOverdueLedgers = await RentLedger.find({
    tenantId: userId,
    status: { $in: ['pending', 'partially_paid'] },
    dueDate: { $lt: today },
    penaltyApplied: false
  });

  for (const ledger of pendingOverdueLedgers) {
    if (ledger.ledgerType === 'utility') {
      ledger.amountDue += 50;
    } else {
      ledger.amountDue += 100;
    }
    ledger.penaltyApplied = true;
    ledger.status = 'overdue';
    await ledger.save();
  }
  // --- End Apply Late Penalties ---

  // Get their rent ledgers
  const ledgers = await RentLedger.find({ tenantId: userId }).sort({ dueDate: -1 });
  
  // Get their maintenance requests
  const maintenanceRequests = await MaintenanceRequest.find({ tenantId: userId }).sort({ raisedAt: -1 });

  // Get utility bills (where user is part of the splitAcross array or no splitAcross is defined yet as a fallback)
  const UtilityBill = require('../models/UtilityBill.model');
  const utilityBills = await UtilityBill.find({
    roomId: activeBooking.room._id,
    $or: [
      { splitAcross: userId },
      { splitAcross: { $size: 0 } }
    ]
  }).sort({ billingMonth: -1 });

  res.render('tenant-dashboard', {
    title: 'Tenant Dashboard',
    booking: activeBooking,
    room: activeBooking.room,
    ledgers,
    maintenanceRequests,
    utilityBills,
  });
});

exports.createMaintenanceRequest = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { description } = req.body;

  const activeBooking = await Booking.findOne({
    userId: userId,
    bookingType: 'long_term',
    status: { $in: ['pending', 'confirmed'] }
  });

  if (!activeBooking) {
    return res.redirect('/tenant/dashboard');
  }

  await MaintenanceRequest.create({
    tenantId: userId,
    roomId: activeBooking.room,
    description,
    status: 'pending',
    raisedAt: new Date()
  });

  res.redirect('/tenant/dashboard');
});

// POST /tenant/notice — tenant gives notice to vacate
exports.giveNotice = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { expectedMoveOutDate } = req.body;

  const activeBooking = await Booking.findOne({
    userId: userId,
    bookingType: 'long_term',
    status: { $in: ['pending', 'confirmed'] },
    noticeGivenDate: { $exists: false }
  });

  if (!activeBooking) {
    return res.redirect('/tenant/dashboard?error=No active booking found or notice already given');
  }

  const moveOut = new Date(expectedMoveOutDate);
  moveOut.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (moveOut <= today) {
    return res.redirect('/tenant/dashboard?error=Move-out date must be in the future');
  }

  activeBooking.noticeGivenDate = today;
  activeBooking.expectedMoveOutDate = moveOut;
  await activeBooking.save();

  // Create a notification for admin (log to console if no notification system yet)
  const { createNotification } = require('./notification.controller');
  // Notify the tenant
  await createNotification(
    userId,
    'Notice to Vacate Submitted',
    `Your notice to vacate has been submitted. Expected move-out: ${moveOut.toLocaleDateString()}`,
    'booking',
    '/tenant/dashboard'
  );

  res.redirect('/tenant/dashboard?success=Notice to vacate submitted successfully');
});

