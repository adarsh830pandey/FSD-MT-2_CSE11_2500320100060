require('dotenv').config();

const express = require('express');
const connectDB = require('./config/db');
const { errorHandler, notFound } = require('./middleware/errorMiddleware');

const app = express();
app.use(express.json());

app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Hotel Room Management API',
    data: { endpoints: ['/api/rooms', '/api/customers', '/api/bookings'] }
  });
});

app.use('/api/rooms', require('./routes/roomRoutes'));
app.use('/api/customers', require('./routes/customerRoutes'));
app.use('/api/bookings', require('./routes/bookingRoutes'));
app.use(notFound);
app.use(errorHandler);

async function startServer() {
  try {
    await connectDB();
    const port = Number(process.env.PORT) || 5000;
    app.listen(port, () => {
      console.log(`Server running on port ${port}`);
    });
  } catch (error) {
    console.error(`Unable to start server: ${error.message}`);
    process.exitCode = 1;
  }
}

if (require.main === module) {
  startServer();
}

module.exports = app;
