const { sendSuccess } = require('../middlewares/errorHandler');
const memberPortalService = require('../services/memberPortal.service');

async function getOverview(req, res, next) {
  try {
    const data = await memberPortalService.getOverview(req.user);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

async function submitPlanRequest(req, res, next) {
  try {
    const result = await memberPortalService.submitPlanRequest(req.user, req.body);
    return sendSuccess(res, result, 201);
  } catch (err) {
    return next(err);
  }
}

async function cancelPendingRequest(req, res, next) {
  try {
    const result = await memberPortalService.cancelPendingRequest(req.user, req.params.id);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

async function updateOwnProfile(req, res, next) {
  try {
    const result = await memberPortalService.updateOwnProfile(req.user, req.body);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getOverview,
  submitPlanRequest,
  cancelPendingRequest,
  updateOwnProfile,
};
