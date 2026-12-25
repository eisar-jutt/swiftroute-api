const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');

exports.protect = async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError(401, 'Not authorized, token missing');

  const { id } = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  req.user = await User.findById(id);
  if (!req.user) throw new AppError(401, 'User no longer exists');
  next();
};

exports.authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    throw new AppError(403, 'Forbidden: you do not have access to this resource');
  }
  next();
};
