require('dotenv').config();
const mongoose = require('mongoose');
const Room = require('./models/Room.model');
const connectDB = require('./config/database');

const rooms = [
  {
    name: 'Ocean View Suite',
    status: 'vacant',
    capacity: 2,
    amenities: ['King Bed', 'Balcony', 'Ocean View', 'Wi-Fi', 'Mini Bar'],
    price: 15000,
    description: 'A luxurious suite offering breathtaking views of the ocean. Perfect for couples seeking a romantic getaway.',
    image: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80'
  },
  {
    name: 'Presidential Penthouse',
    status: 'vacant',
    capacity: 4,
    amenities: ['2 King Beds', 'Private Jacuzzi', 'Living Room', 'Kitchenette', 'City View', 'Wi-Fi'],
    price: 45000,
    description: 'The ultimate luxury experience. Our penthouse features panoramic city views, a private jacuzzi, and expansive living space.',
    image: 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80'
  },
  {
    name: 'Cozy Standard Room',
    status: 'vacant',
    capacity: 2,
    amenities: ['Queen Bed', 'Wi-Fi', 'TV', 'Air Conditioning'],
    price: 4500,
    description: 'A comfortable and budget-friendly option for travelers. Features a cozy queen bed and essential amenities.',
    image: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80'
  },
  {
    name: 'Family Garden Suite',
    status: 'vacant',
    capacity: 5,
    amenities: ['2 Queen Beds', '1 Sofa Bed', 'Garden Access', 'Wi-Fi', 'Kitchenette'],
    price: 12000,
    description: 'Spacious accommodation perfect for families, featuring direct access to our lush private gardens.',
    image: 'https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80'
  },
  {
    name: 'Executive Business Room',
    status: 'vacant',
    capacity: 1,
    amenities: ['King Bed', 'Work Desk', 'High-Speed Wi-Fi', 'Coffee Maker', 'City View'],
    price: 8500,
    description: 'Designed for the modern business traveler, featuring a dedicated workspace and premium high-speed internet.',
    image: 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80'
  },
  {
    name: 'Deluxe Twin Room',
    status: 'vacant',
    capacity: 2,
    amenities: ['2 Twin Beds', 'Wi-Fi', 'TV', 'Air Conditioning', 'Room Service'],
    price: 6000,
    description: 'Ideal for friends or colleagues traveling together, featuring two comfortable twin beds and modern decor.',
    image: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80'
  },
  {
    name: 'Royal Heritage Suite',
    status: 'vacant',
    capacity: 3,
    amenities: ['King Bed', 'Antique Furniture', 'Bathtub', 'Welcome Drink', 'Premium Wi-Fi'],
    price: 25000,
    description: 'Experience royalty in this exquisitely designed suite adorned with vintage aesthetics and modern comforts.',
    image: 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80'
  },
  {
    name: 'Honeymoon Villa',
    status: 'vacant',
    capacity: 2,
    amenities: ['King Bed', 'Private Pool', 'Champagne', 'Spa Bath', 'Ocean View'],
    price: 35000,
    description: 'A secluded villa designed for romance, complete with a private plunge pool and complimentary champagne.',
    image: 'https://images.unsplash.com/photo-1566665797739-1674de7a421a?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80'
  },
  {
    name: 'Studio Apartment',
    status: 'vacant',
    capacity: 2,
    amenities: ['Queen Bed', 'Full Kitchen', 'Washing Machine', 'Wi-Fi', 'City View'],
    price: 9000,
    description: 'Perfect for extended stays, offering the comforts of home with a fully equipped kitchen and laundry facilities.',
    image: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80'
  },
  {
    name: 'Mountain Retreat Cabin',
    status: 'vacant',
    capacity: 4,
    amenities: ['2 Double Beds', 'Fireplace', 'Mountain View', 'Hiking Trails Access'],
    price: 14000,
    description: 'Escape the city in this rustic yet luxurious cabin, featuring a cozy fireplace and stunning mountain vistas.',
    image: 'https://images.unsplash.com/photo-1510798831971-661eb04b3739?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80'
  }
];

async function seedRooms() {
  try {
    await connectDB();
    console.log('Connected to database...');
    
    // Check if rooms already exist to avoid duplicates
    const count = await Room.countDocuments();
    if (count > 0) {
      console.log(`Database already has ${count} rooms. Clearing existing rooms...`);
      await Room.deleteMany({});
    }

    console.log('Inserting 10 sample rooms...');
    await Room.insertMany(rooms);
    console.log('Successfully added 10 beautiful rooms to the database!');
    
    process.exit(0);
  } catch (error) {
    console.error('Error seeding rooms:', error);
    process.exit(1);
  }
}

seedRooms();
