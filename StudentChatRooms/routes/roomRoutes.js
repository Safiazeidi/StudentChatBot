const express = require('express');
const router = express.Router();
const roomController = require('../controllers/roomController');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');


router.get('/', auth, roomController.getAllRooms);

router.post('/', [auth, admin], roomController.createRoom);

router.get('/:id', auth, roomController.getRoomById);

router.post('/:id/join', auth, roomController.joinRoom);

router.post('/:id/leave', auth, roomController.leaveRoom);

router.delete('/:id', [auth, admin], roomController.deleteRoom);

module.exports = router;
