const { sendSuccess } = require('../middlewares/errorHandler');
const qrAttendanceService = require('../services/qrAttendance.service');

async function scanMember(req, res, next) {
  try {
    const result = await qrAttendanceService.scanMember(req.body, req.user);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

async function scanVenue(req, res, next) {
  try {
    const result = await qrAttendanceService.scanVenue(req.body, req.user);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

async function listLogs(req, res, next) {
  try {
    const { logs, summary, pagination } = await qrAttendanceService.listAttendanceLogs({
      period: req.query.period,
      scan_mode: req.query.scan_mode,
      status: req.query.status,
      search: req.query.search,
      page: req.query.page,
      limit: req.query.limit,
    });
    return sendSuccess(res, { logs, summary }, 200, pagination);
  } catch (err) {
    return next(err);
  }
}

async function getMyHistory(req, res, next) {
  try {
    const { pass, logs, pagination } = await qrAttendanceService.getMyHistory(req.user, {
      page: req.query.page,
      limit: req.query.limit,
    });
    return sendSuccess(res, { pass, logs }, 200, pagination);
  } catch (err) {
    return next(err);
  }
}

async function getVenueQr(_req, res, next) {
  try {
    const venue = await qrAttendanceService.getVenueQr();
    return sendSuccess(res, { venue });
  } catch (err) {
    return next(err);
  }
}

async function regenerateVenueQr(req, res, next) {
  try {
    const venue = await qrAttendanceService.regenerateVenueQr(req.user);
    return sendSuccess(res, { venue });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  scanMember,
  scanVenue,
  listLogs,
  getMyHistory,
  getVenueQr,
  regenerateVenueQr,
};
