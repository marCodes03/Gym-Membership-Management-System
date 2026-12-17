const express = require('express');
const { query } = require('../config/db');
const { sendSuccess } = require('../middlewares/errorHandler');
const authRoutes = require('./auth.routes');
const staffRoutes = require('./staff.routes');
const planRoutes = require('./plan.routes');
const memberRoutes = require('./member.routes');
const subscriptionRoutes = require('./subscription.routes');
const memberPortalRoutes = require('./memberPortal.routes');
const attendanceRoutes = require('./attendance.routes');
const notificationRoutes = require('./notification.routes');
const dashboardRoutes = require('./dashboard.routes');
const settingsRoutes = require('./settings.routes');

const router = express.Router();

router.get('/health', async (_req, res, next) => {
  try {
    await query('SELECT 1');
    return sendSuccess(res, {
      status: 'healthy',
      service: 'mad-max-membership-backend',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return next(err);
  }
});

router.use('/auth', authRoutes);
router.use('/staff', staffRoutes);
router.use('/plans', planRoutes);
router.use('/members', memberRoutes);
router.use('/subscriptions', subscriptionRoutes);
router.use('/member-portal', memberPortalRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/notifications', notificationRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/settings', settingsRoutes);

module.exports = router;
