const taskService = require("../business/taskService");
const { sendSuccess, sendPaginated } = require("../utils/response");

const createTask = async (req, res, next) => {
  try {
    const task = await taskService.createTask(req.params.workspaceId, req.user._id, req.body, req.ip);
    return sendSuccess(res, { task }, "Task created", 201);
  } catch (err) {
    next(err);
  }
};

const getTasks = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const { tasks, total } = await taskService.getTasks(req.params.workspaceId, req.query);
    return sendPaginated(res, tasks, total, page, limit);
  } catch (err) {
    next(err);
  }
};

const getTask = async (req, res, next) => {
  try {
    const task = await taskService.getTaskById(req.params.taskId, req.params.workspaceId);
    return sendSuccess(res, { task });
  } catch (err) {
    next(err);
  }
};

const updateTask = async (req, res, next) => {
  try {
    const task = await taskService.updateTask(
      req.params.taskId,
      req.params.workspaceId,
      req.user._id,
      req.body,
      req.userRole,
      req.ip
    );
    return sendSuccess(res, { task }, "Task updated");
  } catch (err) {
    next(err);
  }
};

const updateTaskStatus = async (req, res, next) => {
  try {
    const { status, version } = req.body;
    const task = await taskService.updateTaskStatus(
      req.params.taskId,
      req.params.workspaceId,
      req.user._id,
      status,
      version,
      req.ip
    );
    return sendSuccess(res, { task }, "Task status updated");
  } catch (err) {
    next(err);
  }
};

const deleteTask = async (req, res, next) => {
  try {
    await taskService.deleteTask(req.params.taskId, req.params.workspaceId, req.user._id, req.userRole, req.ip);
    return sendSuccess(res, null, "Task deleted");
  } catch (err) {
    next(err);
  }
};

const getTaskStats = async (req, res, next) => {
  try {
    const stats = await taskService.getTaskStats(req.params.workspaceId);
    return sendSuccess(res, { stats });
  } catch (err) {
    next(err);
  }
};

module.exports = { createTask, getTasks, getTask, updateTask, updateTaskStatus, deleteTask, getTaskStats };
