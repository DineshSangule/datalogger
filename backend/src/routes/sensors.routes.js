const { Router } = require('express');
const sensorsController = require('../controllers/sensors.controller');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  idParam,
  listSensorsValidator,
  createSensorValidator,
  updateSensorValidator,
} = require('../validators/sensors.validator');
const { readingsQueryValidator } = require('../validators/readings.validator');

const router = Router();

router.use(authenticate);

router.get('/', listSensorsValidator, validate, sensorsController.list);
router.get('/:id/live', idParam, validate, sensorsController.getLiveData);
router.get('/:id/daily-metrics', idParam, validate, sensorsController.getDailyMetrics);
router.get('/:id/readings', readingsQueryValidator, validate, sensorsController.getReadings);
router.get('/:id', idParam, validate, sensorsController.getById);
router.post('/', createSensorValidator, validate, sensorsController.create);
router.put('/:id', updateSensorValidator, validate, sensorsController.update);
router.delete('/:id', idParam, validate, sensorsController.remove);

module.exports = router;
