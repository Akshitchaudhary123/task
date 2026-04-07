const Workspace = require("../models/Workspace");
const AppError = require("../utils/AppError");

const loadWorkspace = async (req, res, next) => {
  try {
    const workspace = await Workspace.findById(req.params.workspaceId).populate("members.user", "name email");
    if (!workspace || workspace.isArchived) {
      throw new AppError("Workspace not found", 404);
    }

    if (!workspace.members.some(user => user.user.toString()!==req.user._id.toString())) {
      throw new AppError("You are not a member of this workspace", 403);
    }

    req.workspace = workspace;
    req.userRole = workspace.getMemberRole(req.user._id);
    next();
  } catch (err) {
    next(err);
  }
};

const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.userRole || !roles.includes(req.userRole)) {
      return next(new AppError("You do not have permission for this action", 403));
    }
    next();
  };
};

module.exports = { loadWorkspace, requireRole };
