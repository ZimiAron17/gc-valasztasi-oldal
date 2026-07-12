const { Router } = require('express');
const electionController = require('../controllers/election.controller');
const { validateBody } = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const { uploadPartyLogo } = require('../middleware/upload');
const { csrfProtection } = require('../middleware/csrf');
const { asyncHandler } = require('../utils/asyncHandler');

const router = Router();

router.get('/', asyncHandler(electionController.listElections));
router.get('/active', asyncHandler(electionController.getActiveElections));
router.get('/:id', asyncHandler(electionController.getElection));

router.post(
  '/',
  authenticate,
  requireRole('ADMIN'),
  csrfProtection,
  validateBody(electionController.createElectionSchema),
  asyncHandler(electionController.createElection),
);
router.put(
  '/:id',
  authenticate,
  requireRole('ADMIN'),
  csrfProtection,
  validateBody(electionController.updateElectionSchema),
  asyncHandler(electionController.updateElection),
);
router.delete('/:id', authenticate, requireRole('ADMIN'), csrfProtection, asyncHandler(electionController.deleteElection));

router.post(
  '/:id/candidates',
  authenticate,
  requireRole('ADMIN'),
  csrfProtection,
  uploadPartyLogo,
  validateBody(electionController.addCandidateSchema),
  asyncHandler(electionController.addCandidate),
);
router.delete(
  '/:id/candidates/:candidateId',
  authenticate,
  requireRole('ADMIN'),
  csrfProtection,
  asyncHandler(electionController.removeCandidate),
);

module.exports = router;
