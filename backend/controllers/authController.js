const User = require('../models/User');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const sendEmail = require('../utils/sendEmail');

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' });
};

const hashOtp = (otp) => crypto.createHash('sha256').update(otp).digest('hex');

const createOtp = () => crypto.randomInt(100000, 1000000).toString();

const sendVerificationOtp = async (user) => {
  const otp = createOtp();

  user.otpHash = hashOtp(otp);

  user.otpExpires = new Date(
    Date.now() + 10 * 60 * 1000
  );

  await user.save();

  const message = `
    <div style="
      font-family: Arial, sans-serif;
      max-width: 600px;
      margin: auto;
      padding: 20px;
      border: 1px solid #ddd;
      border-radius: 10px;
    ">
      <h2>Welcome to ShopNest, ${user.name}!</h2>

      <p>Your email verification OTP is:</p>

      <h1 style="
        letter-spacing: 8px;
        color: #ff6b4a;
      ">
        ${otp}
      </h1>

      <p>This OTP will expire in <strong>10 minutes</strong>.</p>

      <p>If you did not create this account, please ignore this email.</p>
    </div>
  `;

  console.log(`Sending OTP email to: ${user.email}`);

  const sent = await sendEmail({
    email: user.email,
    subject: 'ShopNest - Verify Your Email',
    message
  });

  if (!sent) {

    user.otpHash = null;
    user.otpExpires = null;

    await user.save();

    console.error(
      `OTP email could not be sent to ${user.email}`
    );

    return false;
  }

  console.log(
    `OTP email sent successfully to ${user.email}`
  );

  return true;
};

const registerUser = async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!name || !email || password.length < 6) {
      return res.status(400).json({
        message: 'Name, valid email and password of at least 6 characters are required'
      });
    }

    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hashedPassword });

    const otpSent = await sendVerificationOtp(user);

    if (!otpSent) {
      await User.findByIdAndDelete(user._id);
      return res.status(503).json({
        message: 'Registration failed because the verification email could not be sent. Check email configuration and try again.'
      });
    }

    return res.status(201).json({
      message: 'Registration successful. Verify your email with the OTP sent to you.',
      requiresVerification: true,
      email: user.email
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const verifyOtp = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const otp = String(req.body.otp || '').trim();

    if (!email || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: 'Valid email and 6-digit OTP are required' });
    }

    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (user.isEmailVerified) {
      return res.status(400).json({ message: 'Email is already verified. Please login.' });
    }

    if (!user.otpHash || !user.otpExpires || user.otpExpires.getTime() < Date.now()) {
      return res.status(400).json({ message: 'OTP is invalid or expired. Request a new OTP.' });
    }

    if (hashOtp(otp) !== user.otpHash) {
      return res.status(400).json({ message: 'Invalid OTP' });
    }

    user.isEmailVerified = true;
    user.otpHash = null;
    user.otpExpires = null;
    await user.save();

    return res.json({
      message: 'Email verified successfully. You can now login.'
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const resendOtp = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const user = await User.findOne({ email });

    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.isEmailVerified) {
      return res.status(400).json({ message: 'Email is already verified. Please login.' });
    }

    const sent = await sendVerificationOtp(user);
    if (!sent) {
      return res.status(503).json({ message: 'Could not send OTP. Check email configuration.' });
    }

    return res.json({ message: 'A new OTP has been sent to your email.' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const loginUser = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    const user = await User.findOne({ email });

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    if (user.isEmailVerified === false) {
      return res.status(403).json({
        message: 'Please verify your email with the OTP before logging in.',
        code: 'EMAIL_NOT_VERIFIED',
        email: user.email
      });
    }

    return res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user._id)
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const getUsers = async (req, res) => {
  try {
    const users = await User.find({}).select('-password -otpHash -otpExpires');
    return res.json(users);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

module.exports = {
  registerUser,
  verifyOtp,
  resendOtp,
  loginUser,
  getUsers
};
