const mongoose = require('mongoose');
const AppError = require('../utils/AppError');

// Parsed (and stripped) data is stored in req.validated
module.exports = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const message = result.error.issues
      .map((i) => `${i.path.join('.') || source}: ${i.message}`)
      .join(', ');
    throw new AppError(400, message);
  }
  req.validated = result.data;
  next();
};

module.exports.objectId = (req, res, next, value) => {
  if (!mongoose.isValidObjectId(value)) return next(new AppError(400, 'Invalid id'));
  next();
};
