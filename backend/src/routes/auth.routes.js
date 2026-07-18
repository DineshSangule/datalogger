const { Router } = require('express');
const authController = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const validate = require('../middleware/validate');
const { loginValidator, verifyPasswordValidator } = require('../validators/auth.validator');

const router = Router();

router.post('/login', createRateLimiter('auth-login'), loginValidator, validate, authController.login);
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.me);
router.post('/verify-password', authenticate, verifyPasswordValidator, validate, authController.verifyPassword);

module.exports = router;
