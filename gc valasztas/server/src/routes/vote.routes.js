const { Router } = require('express');
const voteController = require('../controllers/vote.controller');
const { validateBody } = require('../middleware/validate');
const { authenticate, requirePasswordChanged } = require('../middleware/auth');
const { voteLimiter } = require('../middleware/rateLimit');
const { csrfProtection } = require('../middleware/csrf');
const { asyncHandler } = require('../utils/asyncHandler');

const router = Router();

router.post(
  '/',
  authenticate,
  requirePasswordChanged,
  voteLimiter,
  csrfProtection,
  validateBody(voteController.castVoteSchema),
  asyncHandler(voteController.castVote),
);
router.get('/status/:electionId', authenticate, asyncHandler(voteController.getMyVoteStatus));

module.exports = router;
