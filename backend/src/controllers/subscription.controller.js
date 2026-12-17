const { sendSuccess } = require('../middlewares/errorHandler');
const memberService = require('../services/member.service');
const subscriptionService = require('../services/subscription.service');

async function getReferenceData(_req, res, next) {
  try {
    const data = await memberService.getReferenceData();
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

async function enrollOrRenew(req, res, next) {
  try {
    const result = await subscriptionService.enrollOrRenew(req.body, req.user);
    return sendSuccess(res, result, 201);
  } catch (err) {
    return next(err);
  }
}

async function approvePendingRequest(req, res, next) {
  try {
    const result = await subscriptionService.approvePendingRequest(req.params.id, req.user);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

async function freezeSubscription(req, res, next) {
  try {
    const result = await subscriptionService.freezeSubscription(req.params.id, req.body, req.user);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

async function unfreezeSubscription(req, res, next) {
  try {
    const result = await subscriptionService.unfreezeSubscription(req.params.id, req.user);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

async function cancelSubscription(req, res, next) {
  try {
    const result = await subscriptionService.cancelSubscription(req.params.id, req.body, req.user);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getReferenceData,
  enrollOrRenew,
  approvePendingRequest,
  freezeSubscription,
  unfreezeSubscription,
  cancelSubscription,
};
