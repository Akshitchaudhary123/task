const Workspace = require("../models/Workspace");
const User = require("../models/User");
const Task = require("../models/Task");
const AppError = require("../utils/AppError");
const { logActivity } = require("../jobs/activityQueue");

const createWorkspace = async (userId, { name, description }, ipAddress) => {
  const workspace = await Workspace.create({
    name,
    description,
    owner: userId,
    members: [{ user: userId, role: "owner" }],
  });

  await logActivity({
    action: "workspace.created",
    actor: userId,
    workspace: workspace._id,
    target: workspace._id.toString(),
    targetModel: "Workspace",
    metadata: { name },
    ipAddress,
  });

  return workspace;
};

const getWorkspaces = async (userId, { page = 1, limit = 10, search, sort = "-createdAt" }) => {
  const skip = (page - 1) * limit;

  const query = {
    "members.user": userId,
    isArchived: false,
  };

  if (search) {
    query.$text = { $search: search };
  }

  const [workspaces, total] = await Promise.all([
    Workspace.find(query).populate("owner", "name email").sort(sort).skip(skip).limit(parseInt(limit)),
    Workspace.countDocuments(query),
  ]);

  return { workspaces, total };
};

const getWorkspaceById = async (workspaceId) => {
  const workspace = await Workspace.findById(workspaceId)
    .populate("owner", "name email")
    .populate("members.user", "name email");

  if (!workspace || workspace.isArchived) {
    throw new AppError("Workspace not found", 404);
  }

  return workspace;
};

const updateWorkspace = async (workspace, updates, userId, ipAddress) => {
  const allowedFields = ["name", "description"];
  allowedFields.forEach((field) => {
    if (updates[field] !== undefined) workspace[field] = updates[field];
  });

  await workspace.save();

  await logActivity({
    action: "workspace.updated",
    actor: userId,
    workspace: workspace._id,
    target: workspace._id.toString(),
    targetModel: "Workspace",
    metadata: updates,
    ipAddress,
  });

  return workspace;
};

const deleteWorkspace = async (workspace, userId, ipAddress) => {
  await Task.deleteMany({ workspace: workspace._id });

  workspace.isArchived = true;
  await workspace.save();

  await logActivity({
    action: "workspace.deleted",
    actor: userId,
    workspace: workspace._id,
    target: workspace._id.toString(),
    targetModel: "Workspace",
    metadata: { name: workspace.name },
    ipAddress,
  });
};

const addMember = async (workspace, { email, role }, userId, ipAddress) => {
  const userToAdd = await User.findOne({ email, isActive: true });
  if (!userToAdd) throw new AppError("User not found", 404);

  if (workspace.isMember(userToAdd._id)) {
    throw new AppError("User is already a member of this workspace", 409);
  }

  workspace.members.push({ user: userToAdd._id, role: role || "member" });
  await workspace.save();

  await logActivity({
    action: "workspace.member_added",
    actor: userId,
    workspace: workspace._id,
    target: userToAdd._id.toString(),
    targetModel: "User",
    metadata: { email, role },
    ipAddress,
  });

  return workspace;
};

const removeMember = async (workspace, memberId, userId, ipAddress) => {
  const memberToRemove = workspace.members.find((m) => m.user._id.toString() === memberId || m.user.toString() === memberId);

  if (!memberToRemove) throw new AppError("Member not found in workspace", 404);

  if (memberToRemove.role === "owner") {
    throw new AppError("Cannot remove the workspace owner", 400);
  }

  workspace.members = workspace.members.filter((m) => {
    const id = m.user._id ? m.user._id.toString() : m.user.toString();
    return id !== memberId;
  });

  await workspace.save();

  await Task.updateMany(
    { workspace: workspace._id, assignedTo: memberId },
    { $set: { assignedTo: null } }
  );

  await logActivity({
    action: "workspace.member_removed",
    actor: userId,
    workspace: workspace._id,
    target: memberId,
    targetModel: "User",
    ipAddress,
  });
};

const updateMemberRole = async (workspace, memberId, role, userId, ipAddress) => {
  const member = workspace.members.find((m) => {
    const id = m.user._id ? m.user._id.toString() : m.user.toString();
    return id === memberId;
  });

  if (!member) throw new AppError("Member not found in workspace", 404);
  if (member.role === "owner") throw new AppError("Cannot change the owner role", 400);
  if (role === "owner") throw new AppError("Use transfer ownership to assign owner role", 400);

  const previousRole = member.role;
  member.role = role;
  await workspace.save();

  await logActivity({
    action: "workspace.member_role_changed",
    actor: userId,
    workspace: workspace._id,
    target: memberId,
    targetModel: "User",
    metadata: { previousRole, newRole: role },
    ipAddress,
  });

  return workspace;
};

const getWorkspaceActivity = async (workspaceId, { page = 1, limit = 20 }) => {
  const ActivityLog = require("../models/ActivityLog");
  const skip = (page - 1) * limit;

  const [logs, total] = await Promise.all([
    ActivityLog.find({ workspace: workspaceId })
      .populate("actor", "name email")
      .sort("-createdAt")
      .skip(skip)
      .limit(parseInt(limit)),
    ActivityLog.countDocuments({ workspace: workspaceId }),
  ]);

  return { logs, total };
};

module.exports = {
  createWorkspace,
  getWorkspaces,
  getWorkspaceById,
  updateWorkspace,
  deleteWorkspace,
  addMember,
  removeMember,
  updateMemberRole,
  getWorkspaceActivity,
};
