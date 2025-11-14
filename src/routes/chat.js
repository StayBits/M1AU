const express = require('express');
const ChatController = require('../controllers/chatController');

const router = express.Router();

// POST /chat
router.post('/', ChatController.handleMessage);

module.exports = router;
