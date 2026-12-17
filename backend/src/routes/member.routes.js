const express = require('express');
const memberController = require('../controllers/member.controller');
const { requireAuth, requireRole } = require('../middlewares/auth');

const router = express.Router();

router.use(requireAuth, requireRole('ADMIN', 'OWNER', 'STAFF'));

router.get('/', memberController.listMembers);
router.post('/', memberController.createMember);
router.put('/:id', memberController.updateMember);
router.get('/:id/subscriptions', memberController.getMemberSubscriptions);

module.exports = router;
