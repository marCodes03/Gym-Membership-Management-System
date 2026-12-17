const express = require('express');
const subscriptionController = require('../controllers/subscription.controller');
const { requireAuth, requireRole } = require('../middlewares/auth');

const router = express.Router();

const requireSubscriptionCanceller = requireRole(
  ['ADMIN', 'OWNER'],
  'Only a Gym Owner or Administrator can cancel a membership subscription.'
);

router.use(requireAuth);

router.get(
  '/reference-data',
  requireRole('ADMIN', 'OWNER', 'STAFF', 'MEMBER'),
  subscriptionController.getReferenceData
);
router.post('/enroll', requireRole('ADMIN', 'OWNER', 'STAFF'), subscriptionController.enrollOrRenew);
router.post(
  '/:id/approve',
  requireRole('ADMIN', 'OWNER', 'STAFF'),
  subscriptionController.approvePendingRequest
);
router.post(
  '/:id/freeze',
  requireRole('ADMIN', 'OWNER', 'STAFF'),
  subscriptionController.freezeSubscription
);
router.post(
  '/:id/unfreeze',
  requireRole('ADMIN', 'OWNER', 'STAFF'),
  subscriptionController.unfreezeSubscription
);
router.post('/:id/cancel', requireSubscriptionCanceller, subscriptionController.cancelSubscription);

module.exports = router;
