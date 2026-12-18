const mongoose = require('mongoose');

async function connectDB() {
  const { MONGO_URI } = process.env;

  if (!MONGO_URI) {
    throw new Error('MONGO_URI is not set. Add it to the .env file.');
  }

  await mongoose.connect(MONGO_URI, { dbName: 'hotel_management' });
  console.log('MongoDB connected: hotel_management');
}

module.exports = connectDB;
