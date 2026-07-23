require('dotenv').config();
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

// Import models
const User = require('./models/User.model');
const Room = require('./models/Room.model');
const Booking = require('./models/Booking.model');
const Activity = require('./models/Activity.model');

// Create exports directory if it doesn't exist
const exportDir = path.join(__dirname, 'database-exports');
if (!fs.existsSync(exportDir)) {
  fs.mkdirSync(exportDir);
}

const exportData = async () => {
  try {
    // Connect to database
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/roomBooking');
    console.log('Connected to database for export...');

    // Function to export a specific collection
    const exportCollection = async (Model, filename) => {
      const data = await Model.find({}).lean();
      fs.writeFileSync(
        path.join(exportDir, filename),
        JSON.stringify(data, null, 2)
      );
      console.log(`Exported ${data.length} records to ${filename}`);
    };

    // Export all collections
    await exportCollection(User, 'users.json');
    await exportCollection(Room, 'rooms.json');
    await exportCollection(Booking, 'bookings.json');
    await exportCollection(Activity, 'activities.json');

    console.log(`All data successfully exported to the '${exportDir}' folder.`);
    process.exit(0);
  } catch (error) {
    console.error('Export error:', error);
    process.exit(1);
  }
};

exportData();
