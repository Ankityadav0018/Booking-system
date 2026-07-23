require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User.model');
const connectDB = require('./config/database');

async function seedAdmin() {
  try {
    await connectDB();
    console.log('Connected to database...');
    
    // Check if an admin already exists
    const adminExists = await User.findOne({ role: 'admin' });
    if (adminExists) {
      console.log('Admin user already exists in the database with email:', adminExists.email);
      process.exit(0);
    }

    console.log('No admin found. Creating a default admin user...');
    
    const adminPassword = await bcrypt.hash('admin123', 10);
    
    const adminUser = await User.create({
      name: 'System Admin',
      email: 'admin@booking.com',
      password: adminPassword,
      role: 'admin',
    });
    
    console.log('Successfully created admin user:');
    console.log(`Email: ${adminUser.email}`);
    console.log(`Password: admin123`);
    console.log('Please log in using these credentials on the main /login page.');
    
    process.exit(0);
  } catch (error) {
    console.error('Error seeding admin:', error);
    process.exit(1);
  }
}

seedAdmin();
