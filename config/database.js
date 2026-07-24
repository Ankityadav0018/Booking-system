const mongoose = require('mongoose');

// ──────────────────────────────────────────────────────────────────────────────
// Connection caching for serverless environments (Vercel / AWS Lambda)
//
// Without this, every cold function invocation opens a brand-new MongoDB
// connection: DNS lookup → TCP handshake → TLS negotiation → auth → ready.
// That typically adds 300–900ms before a single query can run.
//
// With caching, the connection is established once and stored on the global
// object which survives between invocations inside the same container, so
// subsequent requests within that container reuse the open socket at ~0ms cost.
// ──────────────────────────────────────────────────────────────────────────────

let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

const connectDB = async () => {
  // Return existing connection immediately — no extra I/O
  if (cached.conn) return cached.conn;

  // If another concurrent invocation already kicked off the connect(), wait for
  // the same promise instead of opening a second connection in parallel.
  if (!cached.promise) {
    cached.promise = mongoose
      .connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/roomBooking', {
        // useNewUrlParser / useUnifiedTopology are deprecated in Mongoose 7+
        // and have no effect, but kept for backward-compat with older Mongoose
        useNewUrlParser: true,
        useUnifiedTopology: true,
        // Keep socket alive between serverless invocations
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
      })
      .then((m) => {
        console.log(`MongoDB Connected: ${m.connection.host}`);
        return m;
      })
      .catch((err) => {
        // Reset so the next request can retry rather than hanging forever
        cached.promise = null;
        console.error('Database connection error:', err.message);
        if (!process.env.VERCEL) process.exit(1);
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
};

// Keep event listeners for visibility in logs
mongoose.connection.on('disconnected', () => {
  // Reset cache so the next request triggers a fresh connection
  cached.conn = null;
  cached.promise = null;
  console.log('MongoDB disconnected — connection cache cleared');
});

mongoose.connection.on('error', (err) => {
  console.error('MongoDB connection error:', err);
});

module.exports = connectDB;
