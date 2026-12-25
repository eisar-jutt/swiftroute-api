require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Rider = require('./models/Rider');

const users = [
  { name: 'Demo Admin', email: 'admin@swiftroute.demo', phone: '03000000001', role: 'admin',
    password: process.env.SEED_ADMIN_PASSWORD || 'Admin@123' },
  { name: 'Demo Customer', email: 'customer@swiftroute.demo', phone: '03000000002', role: 'customer',
    password: process.env.SEED_CUSTOMER_PASSWORD || 'Customer@123' },
];

(async () => {
  try {
    await connectDB();
    for (const u of users) {
      if (!(await User.exists({ email: u.email }))) await User.create(u);
    }
    await Rider.updateOne(
      { phone: '03000000003' },
      { $setOnInsert: { name: 'Demo Rider', city: 'Karachi', active: true } },
      { upsert: true }
    );
    console.log('Seed complete');
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
