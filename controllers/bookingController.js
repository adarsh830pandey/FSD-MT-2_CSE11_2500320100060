const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Customer = require('../models/Customer');
const Room = require('../models/Room');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const syncRoomStatus = require('../utils/roomStatus');

const allowedFields = new Set([
  'customer',
  'room',
  'checkIn',
  'checkOut',
  'numberOfGuests',
  'bookingStatus'
]);

function validateId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw httpError(400, 'Invalid booking ID');
  }
}

function validatePayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw httpError(400, 'Request body must be a JSON object');
  }

  const keys = Object.keys(payload);
  if (keys.length === 0) {
    throw httpError(400, 'At least one booking field is required');
  }

  const unknownFields = keys.filter((key) => !allowedFields.has(key));
  if (unknownFields.length > 0) {
    throw httpError(400, `Unsupported booking field: ${unknownFields[0]}`);
  }
}

function validDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw httpError(400, 'Check-in and check-out must be valid dates');
  }
  return date;
}

function nightsBetween(checkIn, checkOut) {
  const start = Date.UTC(
    checkIn.getUTCFullYear(),
    checkIn.getUTCMonth(),
    checkIn.getUTCDate()
  );
  const end = Date.UTC(
    checkOut.getUTCFullYear(),
    checkOut.getUTCMonth(),
    checkOut.getUTCDate()
  );
  return Math.max(1, Math.ceil((end - start) / 86400000));
}

async function validateBookingDetails(details, excludedBookingId) {
  const customerId = details.customer;
  const roomId = details.room;

  if (!mongoose.isValidObjectId(customerId)) {
    throw httpError(400, 'A valid customer ID is required');
  }
  if (!mongoose.isValidObjectId(roomId)) {
    throw httpError(400, 'A valid room ID is required');
  }

  const [customer, room] = await Promise.all([
    Customer.findById(customerId),
    Room.findById(roomId)
  ]);
  if (!customer) {
    throw httpError(404, 'Customer not found');
  }
  if (!room) {
    throw httpError(404, 'Room not found');
  }

  const checkIn = validDate(details.checkIn);
  const checkOut = validDate(details.checkOut);
  if (checkOut <= checkIn) {
    throw httpError(400, 'Check-out must be later than check-in');
  }

  const numberOfGuests = Number(details.numberOfGuests);
  if (!Number.isInteger(numberOfGuests) || numberOfGuests < 1) {
    throw httpError(400, 'Number of guests must be a positive whole number');
  }
  if (numberOfGuests > room.capacity) {
    throw httpError(400, 'Number of guests exceeds the room capacity');
  }

  if (details.bookingStatus === 'Confirmed' && room.status === 'Maintenance') {
    throw httpError(409, 'Room is under maintenance and cannot be booked');
  }

  if (details.bookingStatus === 'Confirmed') {
    const overlapQuery = {
      room: room._id,
      bookingStatus: 'Confirmed',
      checkIn: { $lt: checkOut },
      checkOut: { $gt: checkIn }
    };
    if (excludedBookingId) {
      overlapQuery._id = { $ne: excludedBookingId };
    }

    if (await Booking.exists(overlapQuery)) {
      throw httpError(409, 'Room is already booked for the selected dates');
    }
  }

  const totalPrice = Math.round(
    nightsBetween(checkIn, checkOut) * room.pricePerNight * 100
  ) / 100;

  return { customer, room, checkIn, checkOut, numberOfGuests, totalPrice };
}

exports.createBooking = asyncHandler(async (req, res) => {
  validatePayload(req.body);
  const details = await validateBookingDetails({
    ...req.body,
    bookingStatus: req.body.bookingStatus || 'Confirmed'
  });

  const booking = await Booking.create({
    customer: details.customer._id,
    room: details.room._id,
    checkIn: details.checkIn,
    checkOut: details.checkOut,
    numberOfGuests: details.numberOfGuests,
    totalPrice: details.totalPrice,
    bookingStatus: req.body.bookingStatus || 'Confirmed'
  });

  await syncRoomStatus(details.room._id);
  await booking.populate([
    { path: 'customer', select: 'name email phone' },
    { path: 'room', select: 'roomNumber roomType pricePerNight status' }
  ]);
  res.status(201).json({
    success: true,
    message: 'Booking created',
    data: booking
  });
});

exports.getBookings = asyncHandler(async (req, res) => {
  const bookings = await Booking.find()
    .populate('customer', 'name email phone')
    .populate('room', 'roomNumber roomType pricePerNight status')
    .sort({ createdAt: -1 });
  res.status(200).json({
    success: true,
    message: 'Bookings retrieved',
    data: bookings
  });
});

exports.getBooking = asyncHandler(async (req, res) => {
  validateId(req.params.id);
  const booking = await Booking.findById(req.params.id)
    .populate('customer', 'name email phone')
    .populate('room', 'roomNumber roomType pricePerNight status');
  if (!booking) {
    throw httpError(404, 'Booking not found');
  }
  res.status(200).json({
    success: true,
    message: 'Booking retrieved',
    data: booking
  });
});

exports.updateBooking = asyncHandler(async (req, res) => {
  validateId(req.params.id);
  validatePayload(req.body);
  const booking = await Booking.findById(req.params.id);
  if (!booking) {
    throw httpError(404, 'Booking not found');
  }

  const previousRoomId = booking.room;
  const details = await validateBookingDetails({
    customer: req.body.customer === undefined ? booking.customer : req.body.customer,
    room: req.body.room === undefined ? booking.room : req.body.room,
    checkIn: req.body.checkIn === undefined ? booking.checkIn : req.body.checkIn,
    checkOut: req.body.checkOut === undefined ? booking.checkOut : req.body.checkOut,
    numberOfGuests: req.body.numberOfGuests === undefined
      ? booking.numberOfGuests
      : req.body.numberOfGuests,
    bookingStatus: req.body.bookingStatus === undefined
      ? booking.bookingStatus
      : req.body.bookingStatus
  }, booking._id);

  booking.customer = details.customer._id;
  booking.room = details.room._id;
  booking.checkIn = details.checkIn;
  booking.checkOut = details.checkOut;
  booking.numberOfGuests = details.numberOfGuests;
  booking.totalPrice = details.totalPrice;
  if (req.body.bookingStatus !== undefined) {
    booking.bookingStatus = req.body.bookingStatus;
  }
  await booking.save();

  await Promise.all([
    syncRoomStatus(details.room._id),
    ...(!previousRoomId.equals(details.room._id)
      ? [syncRoomStatus(previousRoomId)]
      : [])
  ]);
  await booking.populate([
    { path: 'customer', select: 'name email phone' },
    { path: 'room', select: 'roomNumber roomType pricePerNight status' }
  ]);
  res.status(200).json({
    success: true,
    message: 'Booking updated',
    data: booking
  });
});

exports.deleteBooking = asyncHandler(async (req, res) => {
  validateId(req.params.id);
  const booking = await Booking.findById(req.params.id);
  if (!booking) {
    throw httpError(404, 'Booking not found');
  }

  const roomId = booking.room;
  await booking.deleteOne();
  await syncRoomStatus(roomId);
  res.status(200).json({
    success: true,
    message: 'Booking deleted',
    data: { id: booking._id }
  });
});
