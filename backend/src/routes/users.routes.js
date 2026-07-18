const { Router } = require('express');
const usersController = require('../controllers/users.controller');
const { authenticate } = require('../middleware/auth');

const router = Router();

router.use(authenticate);

router.get('/',       usersController.list);
router.get('/:id',    usersController.getOne);
router.post('/',      usersController.create);
router.put('/:id',    usersController.update);
router.delete('/:id', usersController.remove);

module.exports = router;
