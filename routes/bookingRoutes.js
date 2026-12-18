const express = require('express');
const bookingController = require('../controllers/bookingController');

const router = express.Router();

router.route('/')
  .post(bookingController.createBooking)
  .get(bookingController.getBookings);
router.route('/:id')
  .get(bookingController.getBooking)
  .put(bookingController.updateBooking)
  .delete(bookingController.deleteBooking);

module.exports = router;
