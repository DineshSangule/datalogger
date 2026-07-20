const { Router } = require('express');
const gatewaysController = require('../controllers/gateways.controller');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  externalIdParam,
  createGatewayValidator,
  updateGatewayValidator,
} = require('../validators/gateways.validator');

const router = Router();

router.use(authenticate);

router.get('/', gatewaysController.list);
router.get('/mqtt/status', gatewaysController.getMqttStatus);
router.get('/:id/live', externalIdParam, validate, gatewaysController.getLiveData);
router.get('/:id/sensors', externalIdParam, validate, gatewaysController.getSensors);
router.get('/:id', externalIdParam, validate, gatewaysController.getById);
router.post('/', createGatewayValidator, validate, gatewaysController.create);
router.put('/:id', updateGatewayValidator, validate, gatewaysController.update);
router.delete('/:id', externalIdParam, validate, gatewaysController.remove);

module.exports = router;
