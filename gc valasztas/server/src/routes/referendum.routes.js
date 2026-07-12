const { Router } = require('express');
const referendumController = require('../controllers/referendum.controller');
const { validateBody } = require('../middleware/validate');
const { authenticate, requireRole, requirePasswordChanged } = require('../middleware/auth');
const { voteLimiter } = require('../middleware/rateLimit');
const { csrfProtection } = require('../middleware/csrf');
const { asyncHandler } = require('../utils/asyncHandler');

const router = Router();

router.get('/', asyncHandler(referendumController.listReferendums));
router.get('/:id', asyncHandler(referendumController.getReferendum));

router.post(
  '/',
  authenticate,
  requireRole('ADMIN'),
  csrfProtection,
  validateBody(referendumController.createReferendumSchema),
  asyncHandler(referendumController.createReferendum),
);
router.put(
  '/:id',
  authenticate,
  requireRole('ADMIN'),
  csrfProtection,
  validateBody(referendumController.updateReferendumSchema),
  asyncHandler(referendumController.updateReferendum),
);
router.delete('/:id', authenticate, requireRole('ADMIN'), csrfProtection, asyncHandler(referendumController.deleteReferendum));

router.post(
  '/:id/vote',
  authenticate,
  requirePasswordChanged,
  voteLimiter,
  csrfProtection,
  validateBody(referendumController.castReferendumVoteSchema),
  asyncHandler(referendumController.castReferendumVote),
);
router.get('/:id/vote/status', authenticate, asyncHandler(referendumController.getMyReferendumVoteStatus));

module.exports = router;
