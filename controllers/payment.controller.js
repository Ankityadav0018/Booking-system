const Razorpay = require('razorpay');
const crypto = require('crypto');
const Booking = require('../models/Booking.model');
const RentLedger = require('../models/RentLedger.model');
const asyncHandler = require('../middleware/asyncHandler.middleware');

// Initialize Razorpay (use env vars in production)
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_YOUR_KEY_HERE',
  key_secret: process.env.RAZORPAY_KEY_SECRET || 'YOUR_SECRET_HERE',
});

// Render the payment page (for short-term booking or initial PG deposit)
exports.getPaymentPage = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id).populate('room');
  
  if (!booking) {
    return res.status(404).render('error', {
      error: { status: 404, message: 'Booking not found' },
      title: 'Error'
    });
  }

  if (booking.status !== 'pending') {
    return res.render('error', {
      error: { status: 400, message: `Booking is already ${booking.status}` },
      title: 'Invalid Status'
    });
  }

  res.render('payment', {
    title: 'Complete Payment',
    booking,
    room: booking.room,
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_YOUR_KEY_HERE'
  });
});

// Create Razorpay Order
exports.createOrder = asyncHandler(async (req, res) => {
  const { amount, receiptType, receiptId } = req.body;
  
  const options = {
    amount: amount * 100, // Razorpay uses paisa
    currency: 'INR',
    receipt: `${receiptType}_${receiptId}`
  };

  // MOCK MODE FOR DEVELOPMENT: If no Razorpay keys exist, fake an order
  if (!process.env.RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID.includes('YOUR_KEY_HERE')) {
    console.log('⚠️ [DEV MODE] No Razorpay keys found. Generating mock order.');
    return res.json({ 
      success: true, 
      order: { id: 'order_mock_' + Date.now(), amount: options.amount },
      mock: true
    });
  }

  try {
    const order = await razorpay.orders.create(options);
    res.json({ success: true, order, mock: false });
  } catch (error) {
    console.error('Error creating Razorpay order:', error);
    res.status(500).json({ success: false, message: 'Could not generate payment order' });
  }
});

// Verify Razorpay Payment (Webhook/Callback)
exports.verifyPayment = asyncHandler(async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, receiptType, receiptId, isMock } = req.body;

  let isAuthentic = false;
  const paymentMethod = isMock === 'true' ? 'mock' : 'razorpay';

  if (isMock === 'true') {
    isAuthentic = true;
  } else {
    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || 'YOUR_SECRET_HERE')
      .update(body.toString())
      .digest('hex');
    isAuthentic = expectedSignature === razorpay_signature;
  }

  if (isAuthentic) {
    const { createNotification } = require('./notification.controller');

    if (receiptType === 'booking') {
      const booking = await Booking.findById(receiptId);
      if (!booking) return res.status(404).render('error', { error: { status: 404, message: 'Booking not found' }, title: 'Error' });

      booking.status = 'confirmed';
      booking.paymentId = razorpay_payment_id;
      booking.orderId = razorpay_order_id;
      booking.paymentStatus = 'paid';
      booking.paymentMethod = paymentMethod;
      booking.paymentDate = new Date();
      await booking.save();

      // Notify user
      if (booking.userId) {
        await createNotification(
          booking.userId,
          'Booking Confirmed!',
          `Your booking has been confirmed. Payment of ₹${booking.amount.toLocaleString()} received.`,
          'payment',
          `/booking/${booking._id}`
        );
      }

      // If it's a long-term booking, also create the initial Rent Ledger entry
      if (booking.bookingType === 'long_term') {
        const dueDate = new Date(booking.checkInDate.getFullYear(), booking.checkInDate.getMonth(), 10, 23, 59, 59);
        await RentLedger.create({
          tenantId: booking.userId,
          roomId: booking.room,
          month: booking.checkInDate,
          ledgerType: 'rent',
          amountDue: booking.amount,
          amountPaid: booking.amount,
          dueDate: dueDate,
          paidDate: new Date(),
          status: 'paid',
        });
      }

      res.redirect(`/booking/${booking._id}`);

    } else if (receiptType === 'rent') {
      const ledger = await RentLedger.findById(receiptId);
      if (!ledger) return res.status(404).render('error', { error: { status: 404, message: 'Rent ledger not found' }, title: 'Error' });

      ledger.status = 'paid';
      ledger.amountPaid = ledger.amountDue;
      ledger.paidDate = new Date();
      await ledger.save();

      // Notify user
      if (ledger.tenantId) {
        await createNotification(
          ledger.tenantId,
          'Rent Payment Received',
          `Your rent payment of ₹${ledger.amountDue.toLocaleString()} has been recorded. Thank you!`,
          'payment',
          '/tenant/dashboard'
        );
      }

      res.redirect('/tenant/dashboard');
    }
  } else {
    res.status(400).render('error', {
      error: { status: 400, message: 'Payment verification failed. Please contact support.' },
      title: 'Payment Failed'
    });
  }
});

// Process Refund (Stub - Admin Action)
exports.processRefund = asyncHandler(async (req, res) => {
  const { bookingId } = req.body;
  const booking = await Booking.findById(bookingId);
  
  if (!booking) {
    return res.status(404).json({ success: false, message: 'Booking not found' });
  }
  
  if (booking.refundStatus !== 'pending') {
    return res.status(400).json({ success: false, message: 'Refund not pending' });
  }

  // TODO: Integrate with Razorpay Refunds API here
  // const refund = await razorpay.payments.refund(booking.paymentId, { amount: booking.refundAmount * 100 });
  
  booking.refundStatus = 'processed';
  booking.refundDate = new Date();
  await booking.save();

  res.json({ success: true, message: 'Refund processed successfully (stub)' });
});

