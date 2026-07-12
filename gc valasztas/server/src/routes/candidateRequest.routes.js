const { Router } = require('express');
const candidateRequestController = require('../controllers/candidateRequest.controller');
const { validateBody } = require('../middleware/validate');
const { authenticate, requireRole, requirePasswordChanged } = require('../middleware/auth');
const { uploadPartyLogo } = require('../middleware/upload');
const { csrfProtection } = require('../middleware/csrf');
const { asyncHandler } = require('../utils/asyncHandler');

const router = Router();

router.post(
  '/',
  authenticate,
  requirePasswordChanged,
  csrfProtection,
  uploadPartyLogo,
  validateBody(candidateRequestController.createRequestSchema),
  asyncHandler(candidateRequestController.createRequest),
);

router.get('/', authenticate, asyncHandler(candidateRequestController.listRequests));

router.patch(
  '/:id',
  authenticate,
  requireRole('ADMIN'),
  csrfProtection,
  validateBody(candidateRequestController.reviewRequestSchema),
  asyncHandler(candidateRequestController.reviewRequest),
);

module.exports = router;
