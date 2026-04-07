const Task = require("../models/Task");
const Workspace = require("../models/Workspace");
const AppError = require("../utils/AppError");
const { logActivity } = require("../jobs/activityQueue");

const createTask = async (workspaceId, userId, taskData, ipAddress) => {
  const { title, description, assignedTo, priority, dueDate, tags } = taskData;

  if (assignedTo) {
    const workspace = await Workspace.findById(workspaceId);
    if (!workspace.isMember(assignedTo)) {
      throw new AppError("Assigned user is not a member of this workspace", 400);
    }
  }

  const task = await Task.create({
    title,
    description,
    workspace: workspaceId,
    createdBy: userId,
    assignedTo: assignedTo || null,
    priority: priority || "medium",
    dueDate: dueDate || null,
    tags: tags || [],
  });

  await logActivity({
    action: "task.created",
    actor: userId,
    workspace: workspaceId,
    target: task._id.toString(),
    targetModel: "Task",
    metadata: { title, assignedTo, priority },
    ipAddress,
  });

  return task.populate(["createdBy", "assignedTo"]);
};

const getTasks = async (workspaceId, filters) => {
  const { page = 1, limit = 20, status, priority, assignedTo, search, sort = "-createdAt", dueAfter, dueBefore } = filters;

  const skip = (page - 1) * limit;
  const query = { workspace: workspaceId };

  if (status) query.status = status;
  if (priority) query.priority = priority;
  if (assignedTo) {
    query.assignedTo = assignedTo === "unassigned" ? null : assignedTo;
  }
  if (search) query.$text = { $search: search };
  if (dueAfter || dueBefore) {
    query.dueDate = {};
    if (dueAfter) query.dueDate.$gte = new Date(dueAfter);
    if (dueBefore) query.dueDate.$lte = new Date(dueBefore);
  }

  const [tasks, total] = await Promise.all([
    Task.find(query)
      .populate("createdBy", "name email")
      .populate("assignedTo", "name email")
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit)),
    Task.countDocuments(query),
  ]);

  return { tasks, total };
};

const getTaskById = async (taskId, workspaceId) => {
  const task = await Task.findOne({ _id: taskId, workspace: workspaceId })
    .populate("createdBy", "name email")
    .populate("assignedTo", "name email");

  if (!task) throw new AppError("Task not found", 404);
  return task;
};

const updateTask = async (taskId, workspaceId, userId, updates, userRole, ipAddress) => {
  const task = await Task.findOne({ _id: taskId, workspace: workspaceId });
  if (!task) throw new AppError("Task not found", 404);

  const canEdit = ["owner", "admin"].includes(userRole) || task.createdBy.toString() === userId.toString();
  if (!canEdit) throw new AppError("You do not have permission to update this task", 403);

  const allowedFields = ["title", "description", "priority", "dueDate", "tags"];
  const changedFields = {};

  allowedFields.forEach((field) => {
    if (updates[field] !== undefined) {
      changedFields[field] = { from: task[field], to: updates[field] };
      task[field] = updates[field];
    }
  });

  if (updates.assignedTo !== undefined) {
    if (updates.assignedTo) {
      const workspace = await Workspace.findById(workspaceId);
      if (!workspace.isMember(updates.assignedTo)) {
        throw new AppError("Assigned user is not a member of this workspace", 400);
      }
    }
    changedFields.assignedTo = { from: task.assignedTo, to: updates.assignedTo };
    task.assignedTo = updates.assignedTo || null;

    if (updates.assignedTo) {
      await logActivity({
        action: "task.assigned",
        actor: userId,
        workspace: workspaceId,
        target: taskId,
        targetModel: "Task",
        metadata: { assignedTo: updates.assignedTo, taskTitle: task.title },
        ipAddress,
      });
    }
  }

  task.version += 1;
  await task.save();

  await logActivity({
    action: "task.updated",
    actor: userId,
    workspace: workspaceId,
    target: taskId,
    targetModel: "Task",
    metadata: { changes: changedFields },
    ipAddress,
  });

  return task.populate(["createdBy", "assignedTo"]);
};

const updateTaskStatus = async (taskId, workspaceId, userId, newStatus, version, ipAddress) => {
  const task = await Task.findOne({ _id: taskId, workspace: workspaceId });
  if (!task) throw new AppError("Task not found", 404);

  if (version !== undefined && task.version !== version) {
    throw new AppError("Task has been modified by another user, please refresh and try again", 409);
  }

  if (!Task.isValidTransition(task.status, newStatus)) {
    throw new AppError(`Invalid status transition from '${task.status}' to '${newStatus}'`, 400);
  }

  const previousStatus = task.status;
  task.status = newStatus;
  task.version += 1;

  await task.save();

  await logActivity({
    action: "task.status_changed",
    actor: userId,
    workspace: workspaceId,
    target: taskId,
    targetModel: "Task",
    metadata: { from: previousStatus, to: newStatus, taskTitle: task.title },
    ipAddress,
  });

  return task.populate(["createdBy", "assignedTo"]);
};

const deleteTask = async (taskId, workspaceId, userId, userRole, ipAddress) => {
  const task = await Task.findOne({ _id: taskId, workspace: workspaceId });
  if (!task) throw new AppError("Task not found", 404);

  const canDelete = ["owner", "admin"].includes(userRole) || task.createdBy.toString() === userId.toString();
  if (!canDelete) throw new AppError("You do not have permission to delete this task", 403);

  await task.deleteOne();

  await logActivity({
    action: "task.deleted",
    actor: userId,
    workspace: workspaceId,
    target: taskId,
    targetModel: "Task",
    metadata: { title: task.title },
    ipAddress,
  });
};

const getTaskStats = async (workspaceId) => {
  const stats = await Task.aggregate([
    { $match: { workspace: require("mongoose").Types.ObjectId.createFromHexString(workspaceId) } },
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
      },
    },
  ]);

  const result = { todo: 0, in_progress: 0, in_review: 0, done: 0, cancelled: 0, total: 0 };
  stats.forEach((s) => {
    result[s._id] = s.count;
    result.total += s.count;
  });

  return result;
};

module.exports = { createTask, getTasks, getTaskById, updateTask, updateTaskStatus, deleteTask, getTaskStats };
