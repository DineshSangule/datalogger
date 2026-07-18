const { body, param } = require('express-validator');

const idParam = [param('id').isInt({ min: 1 }).withMessage('Valid organization id is required')];

const createOrganizationValidator = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('code').trim().notEmpty().withMessage('Code is required'),
  body('status').optional().isIn(['active', 'inactive']),
];

const updateOrganizationValidator = [
  ...idParam,
  body('name').optional().trim().notEmpty(),
  body('code').optional().trim().notEmpty(),
  body('status').optional().isIn(['active', 'inactive']),
];

module.exports = {
  idParam,
  createOrganizationValidator,
  updateOrganizationValidator,
};
