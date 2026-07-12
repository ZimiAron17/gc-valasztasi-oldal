const { Router } = require('express');
const authController = require('../controllers/auth.controller');
const { validateBody } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');
const { csrfProtection, issueCsrfToken } = require('../middleware/csrf');
const { asyncHandler } = require('../utils/asyncHandler');

const router = Router();

router.get('/csrf-token', issueCsrfToken);

router.post('/login', authLimiter, csrfProtection, validateBody(authController.loginSchema), asyncHandler(authController.login));
router.post('/logout', authenticate, csrfProtection, asyncHandler(authController.logout));
router.get('/me', authenticate, asyncHandler(authController.me));
router.post(
  '/change-password',
  authenticate,
  csrfProtection,
  validateBody(authController.changePasswordSchema),
  asyncHandler(authController.changePassword),
);

module.exports = router;
