const { sendSuccess } = require('../middlewares/errorHandler');
const dashboardService = require('../services/dashboard.service');

async function getSummary(req, res, next) {
  try {
    const result = await dashboardService.getSummary({
      period: req.query.period,
      userId: req.user?.id,
    });
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

module.exports = { getSummary };
