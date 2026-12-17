const express = require('express');
const planController = require('../controllers/plan.controller');
const { requireAuth, requireRole } = require('../middlewares/auth');

const router = express.Router();

const requirePlanManager = requireRole(
  ['ADMIN', 'OWNER'],
  'Only an Administrator or Gym Owner can create or modify membership plans.'
);

router.use(requireAuth);

router.get('/', requireRole('ADMIN', 'OWNER', 'STAFF', 'MEMBER'), planController.listPlans);
router.post('/', requirePlanManager, planController.createPlan);
router.put('/:id', requirePlanManager, planController.updatePlan);
router.patch('/:id/status', requirePlanManager, planController.togglePlanStatus);

module.exports = router;
