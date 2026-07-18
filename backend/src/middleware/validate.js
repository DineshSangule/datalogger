const { validationResult } = require('express-validator');
const { httpError } = require('./errorHandler');

function validate(req, _res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return next(
      httpError(400, 'Validation failed', result.array().map(e => ({
        field: e.path,
        message: e.msg,
      }))),
    );
  }
  next();
}

module.exports = validate;
