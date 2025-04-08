const express = require('express');
const router = express.Router();
const messageController = require('../controllers/messageController');
const auth = require('../middleware/auth');

router.get('/room/:roomId', auth, messageController.getRoomMessages);

router.post('/', auth, messageController.createMessage);

router.get('/search', auth, messageController.searchMessages);

router.delete('/:id', auth, messageController.deleteMessage);

module.exports = router;
