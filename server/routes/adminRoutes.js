const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const { loginAdmin, getAdminMe, getUsers, toggleBlockUser, deleteUser } = require('../controllers/adminController');
const { adminProtect } = require('../middleware/authMiddleware');

const adminLoginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { message: 'Too many admin login attempts. Please try again after 15 minutes.' },
    standardHeaders: true,
    legacyHeaders: false
});

router.post('/login', adminLoginLimiter, loginAdmin);
router.get('/me', adminProtect, getAdminMe);
router.get('/users', adminProtect, getUsers);
router.put('/users/:id/block', adminProtect, toggleBlockUser);
router.route('/users/:id')
    .put(adminProtect, toggleBlockUser)
    .delete(adminProtect, deleteUser);

module.exports = router;
