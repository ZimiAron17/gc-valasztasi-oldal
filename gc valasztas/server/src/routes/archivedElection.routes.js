const { Router } = require('express');
const archivedElectionController = require('../controllers/archivedElection.controller');
const { validateBody } = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const { csrfProtection } = require('../middleware/csrf');
const { asyncHandler } = require('../utils/asyncHandler');

const router = Router();

router.get('/', asyncHandler(archivedElectionController.listArchivedElections));
router.get('/:id', asyncHandler(archivedElectionController.getArchivedElection));

router.post(
  '/',
  authenticate,
  requireRole('ADMIN'),
  csrfProtection,
  validateBody(archivedElectionController.createArchivedElectionSchema),
  asyncHandler(archivedElectionController.createArchivedElection),
);
router.put(
  '/:id',
  authenticate,
  requireRole('ADMIN'),
  csrfProtection,
  validateBody(archivedElectionController.updateArchivedElectionSchema),
  asyncHandler(archivedElectionController.updateArchivedElection),
);
router.delete(
  '/:id',
  authenticate,
  requireRole('ADMIN'),
  csrfProtection,
  asyncHandler(archivedElectionController.deleteArchivedElection),
);

module.exports = router;
