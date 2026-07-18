const { Router } = require('express');
const gatewaysController = require('../controllers/gateways.controller');
const sensorsController = require('../controllers/sensors.controller');
const { authenticate } = require('../middleware/auth');

const router = Router();

router.use(authenticate);

// Gateway CRUD
router.get('/',       gatewaysController.list);
router.post('/',      gatewaysController.create);
router.get('/:id',    gatewaysController.getOne);
router.put('/:id',    gatewaysController.update);
router.delete('/:id', gatewaysController.remove);

// Sensors nested under gateway
router.get('/:gatewayId/sensors',    sensorsController.listByGateway);
router.post('/:gatewayId/sensors',   sensorsController.create);

module.exports = router;
