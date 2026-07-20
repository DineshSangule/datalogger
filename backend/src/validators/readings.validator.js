const { param, query } = require('express-validator');

const readingsQueryValidator = [
  param('id').isInt({ min: 1 }).withMessage('Valid sensor id is required'),
  query('startDate')
    .optional()
    .trim()
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('startDate must be YYYY-MM-DD'),
  query('endDate')
    .optional()
    .trim()
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('endDate must be YYYY-MM-DD'),
  query('frequency')
    .optional()
    .isIn(['1min', '5min', '15min', '1h', 'raw'])
    .withMessage('frequency must be 1min, 5min, 15min, 1h, or raw'),
];

module.exports = { readingsQueryValidator };
