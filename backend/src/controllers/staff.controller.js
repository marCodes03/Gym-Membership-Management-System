const { sendSuccess } = require('../middlewares/errorHandler');
const staffService = require('../services/staff.service');

async function listStaff(req, res, next) {
  try {
    const { items, pagination } = await staffService.listBackofficeAccounts(req.query || {});
    return sendSuccess(res, items, 200, pagination);
  } catch (err) {
    return next(err);
  }
}

async function createStaff(req, res, next) {
  try {
    const created = await staffService.createBackofficeAccount(req.user, req.body || {});
    return sendSuccess(res, created, 201);
  } catch (err) {
    return next(err);
  }
}

async function updateStaff(req, res, next) {
  try {
    const updated = await staffService.updateBackofficeAccount(req.user, req.params.id, req.body || {});
    return sendSuccess(res, updated, 200);
  } catch (err) {
    return next(err);
  }
}

async function resetStaffPassword(req, res, next) {
  try {
    const result = await staffService.resetBackofficePassword(req.user, req.params.id, req.body || {});
    return sendSuccess(res, result, 200);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listStaff,
  createStaff,
  updateStaff,
  resetStaffPassword,
};
