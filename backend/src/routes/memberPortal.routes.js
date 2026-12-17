const express = require('express');
const memberPortalController = require('../controllers/memberPortal.controller');
const { requireAuth, requireRole } = require('../middlewares/auth');

const router = express.Router();

router.use(requireAuth, requireRole('MEMBER'));

router.get('/overview', memberPortalController.getOverview);
router.post('/requests', memberPortalController.submitPlanRequest);
router.delete('/requests/:id', memberPortalController.cancelPendingRequest);
router.put('/profile', memberPortalController.updateOwnProfile);

module.exports = router;
