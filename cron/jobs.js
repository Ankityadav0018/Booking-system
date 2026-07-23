const cron = require('node-cron');
const User = require('../models/User.model');
const RentLedger = require('../models/RentLedger.model');
const MaintenanceRequest = require('../models/MaintenanceRequest.model');
const notificationService = require('../services/notification.service');

const initCronJobs = () => {
  // 1. Rent Reminder Job: Runs every day at 10:00 AM
  // "0 10 * * *"
  cron.schedule('0 10 * * *', async () => {
    console.log('⏰ [Cron] Running Rent Reminder Job...');
    try {
      // Find ledgers where due date is exactly 3 days from now, and status is pending
      const targetDate = new Date();
      targetDate.setDate(targetDate.getDate() + 3);
      
      const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
      const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));

      const upcomingRents = await RentLedger.find({
        status: 'pending',
        dueDate: { $gte: startOfDay, $lte: endOfDay }
      }).populate('userId');

      for (const rent of upcomingRents) {
        if (rent.userId && rent.userId.email) {
          await notificationService.sendRentReminder(rent.userId, rent);
        }
      }
      console.log(`⏰ [Cron] Rent Reminder Job finished. Sent ${upcomingRents.length} reminders.`);
    } catch (error) {
      console.error('❌ [Cron Error] Rent Reminder Job failed:', error);
    }
  });

  // 2. Maintenance Alert Job: Runs every day at 11:00 AM
  // "0 11 * * *"
  cron.schedule('0 11 * * *', async () => {
    console.log('⏰ [Cron] Running Maintenance Alert Job...');
    try {
      // Find open tickets older than 48 hours
      const twoDaysAgo = new Date();
      twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

      const overdueTickets = await MaintenanceRequest.find({
        status: 'open',
        raisedAt: { $lt: twoDaysAgo }
      }).populate('roomId tenantId');

      if (overdueTickets.length > 0) {
        const adminEmail = process.env.ADMIN_EMAIL || 'admin@blissrooms.com'; // Fallback to dummy
        for (const ticket of overdueTickets) {
          await notificationService.sendMaintenanceAlert(adminEmail, ticket);
        }
      }
      console.log(`⏰ [Cron] Maintenance Alert Job finished. Found ${overdueTickets.length} overdue tickets.`);
    } catch (error) {
      console.error('❌ [Cron Error] Maintenance Alert Job failed:', error);
    }
  });

  console.log('✅ Cron jobs initialized (Rent Reminders @ 10AM, Maintenance Alerts @ 11AM)');
};

module.exports = initCronJobs;
