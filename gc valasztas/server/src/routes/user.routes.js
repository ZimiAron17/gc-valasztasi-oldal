const { Router } = require('express');
const userController = require('../controllers/user.controller');
const { validateBody } = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const { csrfProtection } = require('../middleware/csrf');
const { asyncHandler } = require('../utils/asyncHandler');

const router = Router();

router.get('/', authenticate, requireRole('ADMIN'), asyncHandler(userController.listUsers));
router.post(
  '/',
  authenticate,
  requireRole('ADMIN'),
  csrfProtection,
  validateBody(userController.createUserSchema),
  asyncHandler(userController.createUser),
);

module.exports = router;
