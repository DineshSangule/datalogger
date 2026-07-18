const { Router } = require('express');
const usersController = require('../controllers/users.controller');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  idParam,
  listUsersValidator,
  createUserValidator,
  updateUserValidator,
} = require('../validators/users.validator');

const router = Router();

router.use(authenticate);

router.get('/', listUsersValidator, validate, usersController.list);
router.get('/:id', idParam, validate, usersController.getById);
router.post('/', createUserValidator, validate, usersController.create);
router.put('/:id', updateUserValidator, validate, usersController.update);
router.delete('/:id', idParam, validate, usersController.remove);

module.exports = router;
