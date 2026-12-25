require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');

(async () => {
  try {
    if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing in .env');
    await connectDB();
    const port = process.env.PORT || 5000;
    app.listen(port, () => console.log(`Server running on port ${port}`));
  } catch (err) {
    console.error('Startup failed:', err.message);
    process.exit(1);
  }
})();
