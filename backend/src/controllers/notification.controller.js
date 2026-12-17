const { sendSuccess } = require('../middlewares/errorHandler');
const notificationService = require('../services/notification.service');

async function list(req, res, next) {
  try {
    const result = await notificationService.listNotifications({
      userId: req.user.id,
      typeCode: req.query.type_code,
      unreadOnly: req.query.unread_only,
      limit: req.query.limit,
    });
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

async function markAsRead(req, res, next) {
  try {
    const result = await notificationService.markAsRead(req.params.id, req.user.id);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

async function markAllAsRead(req, res, next) {
  try {
    const result = await notificationService.markAllAsRead(req.user.id);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

module.exports = { list, markAsRead, markAllAsRead };
