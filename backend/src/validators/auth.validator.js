const { body } = require('express-validator');

const loginValidator = [
  body('email').trim().isEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required'),
];

const verifyPasswordValidator = [
  body('password').notEmpty().withMessage('Password is required'),
];

module.exports = { loginValidator, verifyPasswordValidator };
