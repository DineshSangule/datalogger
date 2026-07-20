const { body, param } = require('express-validator');

const externalIdParam = [
  param('id').trim().notEmpty().withMessage('Gateway external id is required'),
];

const createGatewayValidator = [
  body('external_id').trim().notEmpty().withMessage('External ID is required'),
  body('hwid').trim().notEmpty().withMessage('HWID is required').isLength({ min: 8, max: 32 }).withMessage('HWID must be between 8 and 32 characters'),
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('area').optional().trim(),
  body('location').optional().trim(),
  body('ip_address').optional({ checkFalsy: true }).trim().isIP().withMessage('Invalid IP address'),
  body('firmware_version').optional().trim(),
];

const updateGatewayValidator = [
  ...externalIdParam,
  body('hwid').optional().trim().notEmpty().withMessage('HWID cannot be empty').isLength({ min: 8, max: 32 }).withMessage('HWID must be between 8 and 32 characters'),
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
  body('area').optional().trim(),
  body('location').optional().trim(),
  body('ip_address').optional({ checkFalsy: true }).trim().isIP().withMessage('Invalid IP address'),
  body('firmware_version').optional().trim(),
];

module.exports = {
  externalIdParam,
  createGatewayValidator,
  updateGatewayValidator,
};
