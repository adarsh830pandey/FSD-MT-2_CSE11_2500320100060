const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Room = require('../models/Room');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const syncRoomStatus = require('../utils/roomStatus');

const allowedFields = new Set([
  'roomNumber',
  'roomType',
  'pricePerNight',
  'capacity',
  'amenities',
  'status'
]);

function validateId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw httpError(400, 'Invalid room ID');
  }
}

function validatePayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw httpError(400, 'Request body must be a JSON object');
  }

  const keys = Object.keys(payload);
  if (keys.length === 0) {
    throw httpError(400, 'At least one room field is required');
  }

  const unknownFields = keys.filter((key) => !allowedFields.has(key));
  if (unknownFields.length > 0) {
    throw httpError(400, `Unsupported room field: ${unknownFields[0]}`);
  }

  if (payload.status === 'Booked') {
    throw httpError(400, 'Room status Booked is managed by active bookings');
  }
}

exports.createRoom = asyncHandler(async (req, res) => {
  validatePayload(req.body);
  const room = await Room.create(req.body);
  res.status(201).json({ success: true, message: 'Room created', data: room });
});

exports.getRooms = asyncHandler(async (req, res) => {
  const rooms = await Room.find().sort({ roomNumber: 1 });
  res.status(200).json({ success: true, message: 'Rooms retrieved', data: rooms });
});

exports.getRoom = asyncHandler(async (req, res) => {
  validateId(req.params.id);
  const room = await Room.findById(req.params.id);
  if (!room) {
    throw httpError(404, 'Room not found');
  }
  res.status(200).json({ success: true, message: 'Room retrieved', data: room });
});

exports.updateRoom = asyncHandler(async (req, res) => {
  validateId(req.params.id);
  validatePayload(req.body);

  const room = await Room.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true
  });
  if (!room) {
    throw httpError(404, 'Room not found');
  }

  await syncRoomStatus(room._id);
  const updatedRoom = await Room.findById(room._id);
  res.status(200).json({
    success: true,
    message: 'Room updated',
    data: updatedRoom
  });
});

exports.deleteRoom = asyncHandler(async (req, res) => {
  validateId(req.params.id);
  const room = await Room.findById(req.params.id);
  if (!room) {
    throw httpError(404, 'Room not found');
  }

  if (await Booking.exists({ room: room._id })) {
    throw httpError(409, 'Room cannot be deleted while booking records reference it');
  }

  await room.deleteOne();
  res.status(200).json({
    success: true,
    message: 'Room deleted',
    data: { id: room._id }
  });
});
