const { Router } = require('express');
const resultsController = require('../controllers/results.controller');
const { asyncHandler } = require('../utils/asyncHandler');

const router = Router();

router.get('/current', asyncHandler(resultsController.getCurrentResults));
router.get('/history', asyncHandler(resultsController.getHistorySummary));
router.get('/election/:id', asyncHandler(resultsController.getElectionResults));
router.get('/referendum/:id', asyncHandler(resultsController.getReferendumResults));

module.exports = router;
