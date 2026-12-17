const { sendSuccess } = require('../middlewares/errorHandler');
const settingsService = require('../services/settings.service');

async function getProfile(_req, res, next) {
  try {
    const profile = await settingsService.getGymProfile();
    return sendSuccess(res, { profile });
  } catch (err) {
    return next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const profile = await settingsService.updateGymProfile(req.body, req.user);
    return sendSuccess(res, { profile });
  } catch (err) {
    return next(err);
  }
}

async function listAuditLogs(req, res, next) {
  try {
    const { audit_logs, pagination } = await settingsService.listAuditLogs({
      page: req.query.page,
      limit: req.query.limit,
      search: req.query.search,
    });
    return sendSuccess(res, { audit_logs }, 200, pagination);
  } catch (err) {
    return next(err);
  }
}

module.exports = { getProfile, updateProfile, listAuditLogs };
