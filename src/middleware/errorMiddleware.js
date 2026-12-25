exports.notFound = (req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
};

// eslint-disable-next-line no-unused-vars
exports.errorHandler = (err, req, res, next) => {
  let status = err.statusCode || err.status || 500;
  let message = err.message;

  if (err.code === 11000) {
    status = 400;
    message = `${Object.keys(err.keyValue || {})[0] || 'Value'} already exists`;
  } else if (err.name === 'ValidationError' || err.name === 'CastError') {
    status = 400;
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    status = 401;
    message = 'Not authorized, invalid or expired token';
  } else if (err.name === 'VersionError') {
    status = 409;
    message = 'This record was just updated by someone else, please retry';
  }

  if (status >= 500) console.error(err);
  const production = process.env.NODE_ENV === 'production';

  res.status(status).json({
    success: false,
    message: status >= 500 && production ? 'Internal server error' : message,
    ...(!production && { stack: err.stack }),
  });
};
