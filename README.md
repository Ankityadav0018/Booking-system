# 🏨 Bliss Rooms - Hybrid PG Accommodation Platform

A complete Room Booking and Paying Guest (PG) management system built with Node.js, Express, MongoDB, and EJS. This guide explains how the entire system handles both short-stay bookings and long-term PG tenants.

## 📋 Table of Contents
1. [What is This System?](#what-is-this-system)
2. [How to Install and Run](#how-to-install-and-run)
3. [System Architecture](#system-architecture)
4. [How Each Part Works](#how-each-part-works)
5. [User Flow](#user-flow)
6. [Admin Features](#admin-features)
7. [Database Structure](#database-structure)
8. [Security Features](#security-features)
9. [Troubleshooting](#troubleshooting)

---

## What is This System?

This is a **Hybrid PG Accommodation Platform** where rooms are utilized efficiently for both short and long stays:
- **Long-Term Tenants**: Book a room as a PG for months, sign digital agreements, and pay monthly recurring rent via a Rent Ledger.
- **Short-Stay Guests**: Book vacant rooms temporarily (like a hotel) until a long-term tenant arrives.
- **Customers**: Sign up, browse filtered rooms (by Male/Female/Co-ed, Single/Double), and book. Guests are smartly redirected to login with preserved destinations.
- **Tenant Dashboard**: Once confirmed, PG tenants get a dashboard to view their Rent Ledger, pay dues via Razorpay, and raise Maintenance tickets.
- **Admins**: Get a comprehensive dashboard showing total capacity, occupancy (long-term vs short-stay), revenue splits, pending KYC approvals, utility bill uploads (with automatic bill splitting), and maintenance queues.
- **Real Payments**: Fully integrated with the live Razorpay checkout module for both short-stay bookings and monthly rent payments.

---

## How to Install and Run

### Step 1: Install Prerequisites
```bash
# Make sure you have Node.js installed (v14 or higher)
node --version

# Make sure MongoDB is installed
mongod --version
```

### Step 2: Install Dependencies
```bash
cd "booking System"
npm install
```

### Step 3: Start MongoDB
```bash
# On macOS (using Homebrew)
brew services start mongodb-community

# On Linux
sudo systemctl start mongod

# On Windows
# Start MongoDB from Services or run mongod command
```

### Step 4: Create Environment File (Optional)
Create a `.env` file in the root directory:
```env
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/roomBooking
SESSION_SECRET=your-secret-key-change-this-in-production
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin123
```

### Step 5: Start the Server
```bash
npm start
```

### Step 6: Seed Sample Data
Open your browser and visit:
```
http://localhost:3000/seed
```
This creates sample rooms in the database.

### Step 7: Access the Application
Open your browser and visit:
```
http://localhost:3000
```

---

## System Architecture

### Folder Structure Explained

```
booking System/
├── config/
│   └── database.js          # Connects to MongoDB database
│
├── controllers/             # Business logic (what happens when user does something)
│   ├── adminController.js   # Admin operations (login, manage rooms/users)
│   ├── authController.js    # Customer login/signup
│   ├── bookingController.js # Booking operations (create, view, cancel)
│   └── roomController.js    # Room operations (list, view details)
│
├── middleware/              # Functions that run before/after requests
│   ├── activityLogger.js    # Logs what users do
│   ├── asyncHandler.js      # Handles errors in async functions
│   ├── auth.js              # Checks if user is admin
│   ├── errorHandler.js      # Shows error pages
│   ├── requireAuth.js       # Checks if user is logged in
│   └── validator.js         # Validates form inputs
│
├── models/                  # Database structure (what data looks like)
│   ├── activity.js          # Activity log structure
│   ├── booking.js           # Booking data structure
│   ├── room.js              # Room data structure
│   └── user.js              # User data structure
│
├── routes/                  # URL paths (which URL does what)
│   ├── admin.js             # Admin URLs (/admin/login, /admin/bookings)
│   ├── auth.js              # Login/signup URLs (/login, /signup)
│   └── index.js             # Customer URLs (/home, /book/:id)
│
├── views/                   # HTML pages (what users see)
│   ├── admin/               # Admin pages
│   ├── auth/                # Login/signup pages
│   ├── partials/            # Reusable page parts (header, footer)
│   └── public/              # CSS and JavaScript files
│
├── server.js                # Main file - starts the server
└── package.json             # Project dependencies
```

---

## How Each Part Works

### 1. **server.js** - The Main Entry Point

This is where everything starts. It:
- Connects to MongoDB database
- Sets up Express server
- Configures security (Helmet, rate limiting)
- Sets up session management (remembers logged-in users)
- Defines all routes
- Handles errors

**Key Code Sections:**
```javascript
// Connect to database
connectDB();

// Security middleware
app.use(helmet());

// Session management (remembers users)
app.use(session({...}));

// Routes
app.use('/', authRoutes);      // Login/signup
app.use('/', routes);          // Customer pages
app.use('/admin', adminRoutes); // Admin pages
```

### 2. **Models** - Database Structure

Models define what data looks like in the database.

**User Model** (`models/user.js`):
- Stores: name, email, password (hashed), phone, role (customer/admin)
- Used for: Login, signup, authentication

**Room Model** (`models/room.js`):
- Stores: name, status (vacant/occupied/maintenance), capacity, price, amenities, image
- Used for: Displaying rooms, checking availability

**Booking Model** (`models/booking.js`):
- Stores: user info, room, date, check-in/check-out dates, status, amount
- Used for: Creating bookings, checking conflicts

### 3. **Controllers** - Business Logic

Controllers handle what happens when users do something.

**authController.js**:
- `getLogin()` - Shows login page
- `postSignup()` - Creates new user account
- `postLogin()` - Checks credentials and logs user in
- `logout()` - Logs user out

**roomController.js**:
- `getAllRooms()` - Gets list of all rooms
- `getRoomById()` - Gets single room details, checks availability
- `seedRooms()` - Creates sample rooms (development only)

**bookingController.js**:
- `createBooking()` - Creates new booking, checks for conflicts
- `getBookingById()` - Gets booking details for payment
- `processPayment()` - Confirms booking after payment
- `getAllBookings()` - Gets all bookings (admin)
- `getUserBookings()` - Gets user's own bookings
- `getBookingDetails()` - Gets detailed booking info (admin)
- `cancelBooking()` - Cancels a booking

**adminController.js**:
- `getLogin()` - Shows admin login page
- `postLogin()` - Validates admin credentials
- `getDashboard()` - Shows admin dashboard
- `getManagement()` - Shows management overview
- `getAllUsers()` - Lists all users
- `getAllRooms()` - Lists all rooms (admin view)
- `saveRoom()` - Creates/updates room
- `deleteRoom()` - Deletes room
- `deleteUser()` - Deletes user
- `deleteBooking()` - Deletes booking

### 4. **Routes** - URL Mapping

Routes connect URLs to controller functions.

**Customer Routes** (`routes/index.js`):
- `GET /home` → Shows all rooms
- `GET /book/:id` → Shows booking form for a room
- `POST /book/:id` → Creates booking
- `GET /payment/:id` → Shows payment page
- `POST /payment/:id` → Processes payment
- `GET /bookings` → Shows user's bookings
- `GET /seed` → Seeds sample rooms (development)

**Auth Routes** (`routes/auth.js`):
- `GET /login` → Shows login/signup page
- `POST /signup` → Creates account
- `POST /login` → Logs in
- `GET /logout` → Logs out

**Admin Routes** (`routes/admin.js`):
- `GET /admin/login` → Admin login page
- `POST /admin/login` → Admin login process
- `GET /admin/logout` → Admin logout
- `GET /admin/dashboard` → Admin dashboard
- `GET /admin/bookings` → All bookings
- `GET /admin/booking/:id` → Booking details
- `GET /admin/rooms` → Manage rooms
- `GET /admin/users` → Manage users
- `GET /admin/management` → Management overview

### 5. **Middleware** - Helper Functions

Middleware runs before/after requests.

**requireAuth.js**:
- Checks if user is logged in
- Redirects to login if not

**auth.js**:
- Checks if user is admin
- Redirects if not admin

**validator.js**:
- Validates form inputs (name, email, dates, phone)
- Shows errors if validation fails

**errorHandler.js**:
- Catches all errors
- Shows user-friendly error pages

**activityLogger.js**:
- Logs user actions to database
- Skips static files (CSS, images)

**asyncHandler.js**:
- Wraps async functions
- Automatically catches errors

### 6. **Views** - HTML Pages

Views are what users see in the browser.

**EJS Templates** (Embedded JavaScript):
- Mix HTML with JavaScript
- Example: `<%= userName %>` shows the user's name
- Example: `<% if (isAdmin) { %>` shows content only to admins

**Key Pages:**
- `views/index.ejs` - Home page (room list)
- `views/book.ejs` - Booking form
- `views/payment.ejs` - Payment page
- `views/payment-success.ejs` - Payment confirmation
- `views/auth/login.ejs` - Login/signup
- `views/user-bookings.ejs` - User's bookings
- `views/admin/bookings.ejs` - Admin bookings list
- `views/admin/rooms.ejs` - Admin room management
- `views/admin/users.ejs` - Admin user management
- `views/admin/booking-details.ejs` - Booking details (admin)

---

## User Flow

### Customer Journey:

1. **Visit Website** → Redirected to `/login`
2. **Sign Up** → Creates account → Redirected to login
3. **Login** → Session created → Redirected to `/home`
4. **Browse Rooms** → See all available rooms
5. **Select Room** → Click "Book Now" → Go to `/book/:id`
6. **Fill Booking Form** → Enter name, email, phone, dates
7. **Submit** → Booking created → Redirected to `/payment/:id`
8. **Enter Payment** → Fill card details → Submit
9. **Payment Success** → Booking confirmed → See confirmation

### Admin Journey:

1. **Admin Login** → Go to `/login` → Enter admin credentials. The system will intelligently redirect to the admin dashboard.
2. **Dashboard** → See all bookings
3. **Manage Rooms** → Add/edit/delete rooms
4. **Manage Users** → View/delete users
5. **View Booking Details** → Click "View" on any booking

---

## Admin Features

### Default Admin Credentials:
- **Username:** `admin`
- **Password:** `admin123`

⚠️ **Change these in production!**

### Admin Can:
- View all bookings
- View booking details
- Cancel bookings
- Add new rooms
- Edit room details (name, price, capacity, amenities, image)
- Delete rooms
- View all users
- Delete users
- See statistics (total bookings, users, rooms)

---

## Database Structure

### Collections (Tables):

**users:**
```javascript
{
  name: "John Doe",
  email: "john@example.com",
  password: "hashed_password",
  phone: "+1234567890",
  role: "customer", // or "admin"
  isActive: true,
  createdAt: Date,
  updatedAt: Date
}
```

**rooms:**
```javascript
{
  name: "Room 101",
  status: "vacant", // or "occupied", "maintenance"
  capacity: 2,
  price: 1000,
  amenities: ["WiFi", "TV", "AC"],
  image: "https://...",
  description: "Comfortable room...",
  createdAt: Date,
  updatedAt: Date
}
```

**bookings:**
```javascript
{
  user: "John Doe",
  userId: ObjectId("..."),
  email: "john@example.com",
  phone: "+1234567890",
  room: ObjectId("..."),
  date: Date("2024-01-15"),
  checkInDate: Date("2024-01-15"),
  checkOutDate: Date("2024-01-16"),
  status: "pending", // or "confirmed", "cancelled", "completed"
  amount: 1000,
  paymentDate: Date,
  createdAt: Date,
  updatedAt: Date
}
```

---

## Security Features

1. **Password Hashing** - Passwords are hashed using bcrypt (never stored in plain text)
2. **Session Management** - Users stay logged in for 24 hours
3. **Input Validation** - All forms are validated server-side
4. **Rate Limiting** - Prevents too many requests
5. **Helmet.js** - Security headers
6. **Authentication** - Protected routes require login
7. **Authorization** - Admin routes require admin role
8. **XSS Protection** - Input sanitization
9. **SQL Injection Prevention** - Using Mongoose (NoSQL injection protection)

---

## Troubleshooting

### MongoDB Connection Error
**Problem:** `MongoDB connection error`
**Solution:** Make sure MongoDB is running:
```bash
brew services start mongodb-community  # macOS
sudo systemctl start mongod            # Linux
```

### Port Already in Use
**Problem:** `Port 3000 already in use`
**Solution:** Change PORT in `.env` file or kill the process using port 3000:
```bash
lsof -ti:3000 | xargs kill  # macOS/Linux
```

### Module Not Found
**Problem:** `Cannot find module`
**Solution:** Run `npm install` to install dependencies

### Validation Errors
**Problem:** Form shows validation errors
**Solution:** Check that all required fields are filled correctly:
- Name: 2-100 characters
- Phone: Required, valid format
- Dates: Must be in future, check-out after check-in

### Room Not Available
**Problem:** Room shows as unavailable
**Solution:** 
- Check if room status is "vacant"
- Check if room is booked for selected date
- Try different dates

### Session Not Working
**Problem:** User gets logged out frequently
**Solution:** 
- Check SESSION_SECRET in `.env`
- Clear browser cookies
- Check session cookie settings

---

## Environment Variables

Create `.env` file:
```env
PORT=3000                                    # Server port
NODE_ENV=development                         # Environment (development/production)
MONGODB_URI=mongodb://localhost:27017/roomBooking  # Database connection
SESSION_SECRET=your-secret-key-change-this   # Secret for sessions
ADMIN_USERNAME=admin                         # Admin username (optional)
ADMIN_PASSWORD=admin123                      # Admin password (optional)
```

---

## Dependencies Explained

- **express** - Web framework (handles HTTP requests)
- **mongoose** - MongoDB object modeling (database operations)
- **ejs** - Template engine (generates HTML)
- **express-session** - Session management (remembers users)
- **bcryptjs** - Password hashing (security)
- **express-validator** - Input validation
- **helmet** - Security headers
- **express-rate-limit** - Rate limiting (prevents abuse)
- **dotenv** - Environment variables

---

## How Booking System Works

1. **User selects a room** → System checks room status
2. **User selects dates** → System checks if room is available on those dates
3. **User submits form** → System validates input
4. **System checks for conflicts** → Queries database for existing bookings
5. **If available** → Creates booking with status "pending"
6. **User pays** → Status changes to "confirmed"
7. **Booking saved** → Can be viewed by user and admin

---

## Code Flow Example: Booking a Room

1. User clicks "Book Now" on room → `GET /book/:id`
2. Route calls `roomController.getRoomById()`
3. Controller fetches room from database
4. Controller checks availability for selected date
5. Controller renders `views/book.ejs` with room data
6. User fills form and submits → `POST /book/:id`
7. Route validates input using `validateBooking` middleware
8. Route calls `bookingController.createBooking()`
9. Controller checks for booking conflicts
10. Controller creates booking in database
11. Controller redirects to `/payment/:id`
12. Payment page loads → User enters payment details
13. User submits payment → `POST /payment/:id`
14. Controller updates booking status to "confirmed"
15. Controller shows success page

---

## API Endpoints

### Public Endpoints:
- `GET /login` - Login/signup page (unified entry point for users and admins)
- `POST /signup` - Create account
- `POST /login` - Login process (smart routing based on role)

### Protected Customer Endpoints:
- `GET /home` - View all rooms
- `GET /book/:id` - Booking form
- `POST /book/:id` - Create booking
- `GET /payment/:id` - Payment page
- `POST /payment/:id` - Process payment
- `GET /bookings` - User's bookings
- `GET /logout` - Logout

### Protected Admin Endpoints:
- `GET /admin/dashboard` - Admin dashboard
- `GET /admin/bookings` - All bookings
- `GET /admin/booking/:id` - Booking details
- `GET /admin/rooms` - Manage rooms
- `GET /admin/users` - Manage users
- `GET /admin/management` - Management overview
- `GET /admin/cancel/:id` - Cancel booking
- `DELETE /admin/room/:id` - Delete room
- `DELETE /admin/user/:id` - Delete user
- `DELETE /admin/booking/:id` - Delete booking

---

## Production Checklist

Before deploying:
- [ ] Change `SESSION_SECRET` to strong random string
- [ ] Change admin credentials
- [ ] Set `NODE_ENV=production`
- [ ] Use secure MongoDB connection
- [ ] Enable HTTPS
- [ ] Set up proper logging
- [ ] Configure backups
- [ ] Set up monitoring
- [ ] Review security settings
- [ ] Test all features

---

## Support

For issues or questions:
1. Check the Troubleshooting section
2. Check browser console for errors
3. Check server logs
4. Verify MongoDB is running
5. Verify all dependencies are installed

---

## License

ISC
