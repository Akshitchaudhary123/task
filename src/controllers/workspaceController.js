const workspaceService = require("../business/workspaceService");
const { sendSuccess, sendPaginated } = require("../utils/response");

const createWorkspace = async (req, res, next) => {
  try {
    const workspace = await workspaceService.createWorkspace(req.user._id, req.body, req.ip);
    return sendSuccess(res, { workspace }, "Workspace created", 201);
  } catch (err) {
    next(err);
  }
};

const getWorkspaces = async (req, res, next) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const { workspaces, total } = await workspaceService.getWorkspaces(req.user._id, req.query);
    return sendPaginated(res, workspaces, total, page, limit);
  } catch (err) {
    next(err);
  }
};

const getWorkspace = async (req, res, next) => {
  try {
    const workspace = await workspaceService.getWorkspaceById(req.params.workspaceId);
    return sendSuccess(res, { workspace });
  } catch (err) {
    next(err);
  }
};

const updateWorkspace = async (req, res, next) => {
  try {
    const workspace = await workspaceService.updateWorkspace(req.workspace, req.body, req.user._id, req.ip);
    return sendSuccess(res, { workspace }, "Workspace updated");
  } catch (err) {
    next(err);
  }
};

const deleteWorkspace = async (req, res, next) => {
  try {
    await workspaceService.deleteWorkspace(req.workspace, req.user._id, req.ip);
    return sendSuccess(res, null, "Workspace deleted");
  } catch (err) {
    next(err);
  }
};

const addMember = async (req, res, next) => {
  try {
    const workspace = await workspaceService.addMember(req.workspace, req.body, req.user._id, req.ip);
    return sendSuccess(res, { workspace }, "Member added");
  } catch (err) {
    next(err);
  }
};

const removeMember = async (req, res, next) => {
  try {
    await workspaceService.removeMember(req.workspace, req.params.memberId, req.user._id, req.ip);
    return sendSuccess(res, null, "Member removed");
  } catch (err) {
    next(err);
  }
};

const updateMemberRole = async (req, res, next) => {
  try {
    const workspace = await workspaceService.updateMemberRole(
      req.workspace,
      req.params.memberId,
      req.body.role,
      req.user._id,
      req.ip
    );
    return sendSuccess(res, { workspace }, "Member role updated");
  } catch (err) {
    next(err);
  }
};

const getWorkspaceActivity = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const { logs, total } = await workspaceService.getWorkspaceActivity(req.params.workspaceId, req.query);
    return sendPaginated(res, logs, total, page, limit);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createWorkspace,
  getWorkspaces,
  getWorkspace,
  updateWorkspace,
  deleteWorkspace,
  addMember,
  removeMember,
  updateMemberRole,
  getWorkspaceActivity,
};
