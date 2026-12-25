const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');

const signToken = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

exports.register = async (req, res) => {
  if (await User.exists({ email: req.validated.email })) {
    throw new AppError(400, 'Email already registered');
  }
  // role is never taken from the client: the schema strips it
  const user = await User.create(req.validated);
  res.status(201).json({ success: true, token: signToken(user), user });
};

exports.login = async (req, res) => {
  const { email, password } = req.validated;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.matchPassword(password))) {
    throw new AppError(401, 'Invalid email or password');
  }
  res.json({ success: true, token: signToken(user), user });
};

exports.getMe = async (req, res) => {
  res.json({ success: true, user: req.user });
};
