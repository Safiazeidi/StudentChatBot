const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const auth = require('../middleware/auth');


router.get('/login', authController.renderLogin);

router.get('/register', authController.renderRegister);

router.post('/register', authController.register);

router.post('/login', authController.login);

router.post('/logout', authController.logout);

router.get('/me', auth, authController.getCurrentUser);

module.exports = router;
