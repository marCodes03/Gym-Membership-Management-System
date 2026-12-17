const { sendSuccess } = require('../middlewares/errorHandler');
const memberService = require('../services/member.service');

async function listMembers(req, res, next) {
  try {
    const { members, summary, pagination } = await memberService.listMembers({
      search: req.query.search,
      status: req.query.status,
      page: req.query.page,
      limit: req.query.limit,
    });
    return sendSuccess(res, { members, summary }, 200, pagination);
  } catch (err) {
    return next(err);
  }
}

async function createMember(req, res, next) {
  try {
    const result = await memberService.createWalkInMember(req.body, req.user);
    return sendSuccess(res, result, 201);
  } catch (err) {
    return next(err);
  }
}

async function updateMember(req, res, next) {
  try {
    const member = await memberService.updateMember(req.params.id, req.body, req.user);
    return sendSuccess(res, { member });
  } catch (err) {
    return next(err);
  }
}

async function getMemberSubscriptions(req, res, next) {
  try {
    const result = await memberService.getMemberSubscriptions(req.params.id);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listMembers,
  createMember,
  updateMember,
  getMemberSubscriptions,
};
