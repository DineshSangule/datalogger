const { Router } = require('express');
const organizationsController = require('../controllers/organizations.controller');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  idParam,
  createOrganizationValidator,
  updateOrganizationValidator,
} = require('../validators/organizations.validator');

const router = Router();

router.use(authenticate);

router.get('/', organizationsController.list);
router.get('/:id', idParam, validate, organizationsController.getById);
router.post('/', createOrganizationValidator, validate, organizationsController.create);
router.put('/:id', updateOrganizationValidator, validate, organizationsController.update);
router.delete('/:id', idParam, validate, organizationsController.remove);

module.exports = router;
