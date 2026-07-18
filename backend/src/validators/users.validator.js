const { body, param, query } = require('express-validator');

const idParam = [param('id').isInt({ min: 1 }).withMessage('Valid user id is required')];

const listUsersValidator = [
  query('organizationId').optional().isInt({ min: 1 }),
];

const createUserValidator = [
  body('organization_id').isInt({ min: 1 }).withMessage('organization_id is required'),
  body('email').trim().isEmail(),
  body('password').notEmpty(),
  body('name').trim().notEmpty(),
  body('role').optional().isIn(['admin', 'operator']),
  body('status').optional().isIn(['active', 'inactive']),
];

const updateUserValidator = [
  ...idParam,
  body('organization_id').optional().isInt({ min: 1 }),
  body('email').optional().trim().isEmail(),
  body('password').optional().notEmpty(),
  body('name').optional().trim().notEmpty(),
  body('role').optional().isIn(['admin', 'operator']),
  body('status').optional().isIn(['active', 'inactive']),
];

module.exports = {
  idParam,
  listUsersValidator,
  createUserValidator,
  updateUserValidator,
};
