const Booking = require('../models/Booking');
const Room = require('../models/Room');

async function syncRoomStatus(roomId) {
  const room = await Room.findById(roomId);
  if (!room || room.status === 'Maintenance') {
    return;
  }

  const now = new Date();
  const hasCurrentBooking = await Booking.exists({
    room: room._id,
    bookingStatus: 'Confirmed',
    checkIn: { $lte: now },
    checkOut: { $gt: now }
  });

  const status = hasCurrentBooking ? 'Booked' : 'Available';
  if (room.status !== status) {
    room.status = status;
    await room.save();
  }
}

module.exports = syncRoomStatus;
