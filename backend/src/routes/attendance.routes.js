const express = require('express');
const attendanceController = require('../controllers/attendance.controller');
const { requireAuth, requireRole } = require('../middlewares/auth');

const router = express.Router();

const requireVenueQrRotator = requireRole(
  ['ADMIN', 'OWNER'],
  'Only a Gym Owner or Administrator can regenerate the Gym Venue QR code.'
);

router.use(requireAuth);

router.post('/scan-member', requireRole('ADMIN', 'OWNER', 'STAFF'), attendanceController.scanMember);
router.post('/scan-venue', requireRole('MEMBER'), attendanceController.scanVenue);
router.get('/logs', requireRole('ADMIN', 'OWNER', 'STAFF'), attendanceController.listLogs);
router.get('/my-history', requireRole('MEMBER'), attendanceController.getMyHistory);
router.get('/venue-qr', requireRole('ADMIN', 'OWNER', 'STAFF'), attendanceController.getVenueQr);
router.post('/venue-qr/regenerate', requireVenueQrRotator, attendanceController.regenerateVenueQr);

module.exports = router;
