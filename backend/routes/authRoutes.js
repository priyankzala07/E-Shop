const express = require('express');
const {
  registerUser,
  verifyOtp,
  resendOtp,
  loginUser,
  getUsers
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { admin } = require('../middleware/adminMiddleware');

const router = express.Router();

router.post('/register', registerUser);
router.post('/verify-otp', verifyOtp);
router.post('/resend-otp', resendOtp);
router.post('/login', loginUser);
router.get('/users', protect, admin, getUsers);

module.exports = router;
