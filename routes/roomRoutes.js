const express = require('express');
const roomController = require('../controllers/roomController');

const router = express.Router();

router.route('/')
  .post(roomController.createRoom)
  .get(roomController.getRooms);
router.route('/:id')
  .get(roomController.getRoom)
  .put(roomController.updateRoom)
  .delete(roomController.deleteRoom);

module.exports = router;
