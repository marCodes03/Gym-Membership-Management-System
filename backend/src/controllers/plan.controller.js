const { sendSuccess } = require('../middlewares/errorHandler');
const planService = require('../services/plan.service');

async function listPlans(req, res, next) {
  try {
    const result = await planService.listPlans({
      search: req.query.search,
      status: req.query.status,
      requesterRole: req.user.role_code,
    });
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

async function createPlan(req, res, next) {
  try {
    const plan = await planService.createPlan(req.body, req.user);
    return sendSuccess(res, { plan }, 201);
  } catch (err) {
    return next(err);
  }
}

async function updatePlan(req, res, next) {
  try {
    const plan = await planService.updatePlan(req.params.id, req.body, req.user);
    return sendSuccess(res, { plan });
  } catch (err) {
    return next(err);
  }
}

async function togglePlanStatus(req, res, next) {
  try {
    const plan = await planService.togglePlanStatus(req.params.id, req.body.is_active, req.user);
    return sendSuccess(res, { plan });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listPlans,
  createPlan,
  updatePlan,
  togglePlanStatus,
};
