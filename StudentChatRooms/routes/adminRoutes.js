const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');


router.get('/users', [auth, admin], adminController.getAllUsers);

router.put('/users/:id', [auth, admin], adminController.updateUser);

router.delete('/users/:id', [auth, admin], adminController.deleteUser);

router.get('/stats', [auth, admin], adminController.getSystemStats);

router.get('/', [auth, admin], adminController.renderAdminPanel);

module.exports = router;
