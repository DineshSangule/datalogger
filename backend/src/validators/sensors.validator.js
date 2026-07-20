const { body, param, query } = require('express-validator');

const idParam = [
  param('id').isInt({ min: 1 }).withMessage('Valid sensor id is required'),
];

const listSensorsValidator = [
  query('gatewayId').optional().trim().notEmpty().withMessage('gatewayId must not be empty'),
];

const createSensorValidator = [
  body('gatewayId').trim().notEmpty().withMessage('gatewayId is required'),
  body('slaveId').optional({ checkFalsy: true }).isInt({ min: 0 }).withMessage('slaveId must be a non-negative integer'),
  body('key').trim().notEmpty().withMessage('Key is required'),
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('type').isIn([
    'temperature', 'humidity', 'ultrasonic', 'pressure', 'co2', 'light',
    'energy', 'switch', 'card', 'flow', 'pm2', 'pm2_5', 'tds'
  ]).withMessage('Invalid sensor type'),
  body('unit').optional({ checkFalsy: true }).trim(),
  body('minValue').optional({ checkFalsy: true }).isFloat().withMessage('minValue must be a number'),
  body('maxValue').optional({ checkFalsy: true }).isFloat().withMessage('maxValue must be a number'),
  body('tankHeight').optional({ checkFalsy: true }).isFloat().withMessage('tankHeight must be a number'),
  body('tankArea').optional({ checkFalsy: true }).isFloat().withMessage('tankArea must be a number'),
  body('sensorOffset').optional({ checkFalsy: true }).isFloat().withMessage('sensorOffset must be a number'),
  body('pins').optional({ checkFalsy: true }).isArray().withMessage('pins must be an array'),
];

const updateSensorValidator = [
  ...idParam,
  body('slaveId').optional({ checkFalsy: true }).isInt({ min: 0 }).withMessage('slaveId must be a non-negative integer'),
  body('key').optional().trim().notEmpty().withMessage('Key cannot be empty'),
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
  body('type').optional().isIn([
    'temperature', 'humidity', 'ultrasonic', 'pressure', 'co2', 'light',
    'energy', 'switch', 'card', 'flow', 'pm2', 'pm2_5', 'tds'
  ]).withMessage('Invalid sensor type'),
  body('unit').optional({ checkFalsy: true }).trim(),
  body('minValue').optional({ checkFalsy: true }).isFloat().withMessage('minValue must be a number'),
  body('maxValue').optional({ checkFalsy: true }).isFloat().withMessage('maxValue must be a number'),
  body('tankHeight').optional({ checkFalsy: true }).isFloat().withMessage('tankHeight must be a number'),
  body('tankArea').optional({ checkFalsy: true }).isFloat().withMessage('tankArea must be a number'),
  body('sensorOffset').optional({ checkFalsy: true }).isFloat().withMessage('sensorOffset must be a number'),
  body('pins').optional({ checkFalsy: true }).isArray().withMessage('pins must be an array'),
];

module.exports = {
  idParam,
  listSensorsValidator,
  createSensorValidator,
  updateSensorValidator,
};
