const express = require('express');
const settingsController = require('../controllers/settings.controller');
const { requireAuth, requireRole } = require('../middlewares/auth');

const router = express.Router();

const requireAdminForAudit = requireRole(
  ['ADMIN'],
  'Administrator Only — System-wide security audit logs are restricted to the Administrator.'
);

router.use(requireAuth);

router.get('/profile', requireRole('ADMIN', 'OWNER'), settingsController.getProfile);
router.put('/profile', requireRole('ADMIN', 'OWNER'), settingsController.updateProfile);
router.get('/audit-logs', requireAdminForAudit, settingsController.listAuditLogs);

module.exports = router;
