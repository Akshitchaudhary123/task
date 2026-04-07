const express = require("express");
const { body, query, param } = require("express-validator");
const taskController = require("../controllers/taskController");
const { authenticate } = require("../middlewares/auth");
const { loadWorkspace } = require("../middlewares/workspaceAccess");
const { validate } = require("../middlewares/validate");
const Task = require("../models/Task");

const router = express.Router({ mergeParams: true });

router.use(authenticate);
router.use([param("workspaceId").isMongoId().withMessage("Invalid workspace ID")], validate, loadWorkspace);

router.post(
  "/",
  [
    body("title").trim().isLength({ min: 2, max: 200 }).withMessage("Title must be 2-200 characters"),
    body("description").optional().trim().isLength({ max: 2000 }).withMessage("Description cannot exceed 2000 characters"),
    body("assignedTo").optional().isMongoId().withMessage("Invalid assignee ID"),
    body("priority").optional().isIn(Task.PRIORITIES).withMessage(`Priority must be one of: ${Task.PRIORITIES.join(", ")}`),
    body("dueDate").optional().isISO8601().withMessage("Due date must be a valid date"),
    body("tags").optional().isArray().withMessage("Tags must be an array"),
  ],
  validate,
  taskController.createTask
);

router.get(
  "/",
  [
    query("page").optional().isInt({ min: 1 }).withMessage("Page must be a positive integer"),
    query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("Limit must be between 1 and 100"),
    query("status").optional().isIn(Task.STATUSES).withMessage(`Status must be one of: ${Task.STATUSES.join(", ")}`),
    query("priority").optional().isIn(Task.PRIORITIES).withMessage(`Priority must be one of: ${Task.PRIORITIES.join(", ")}`),
  ],
  validate,
  taskController.getTasks
);

router.get("/stats", taskController.getTaskStats);

router.get(
  "/:taskId",
  [param("taskId").isMongoId().withMessage("Invalid task ID")],
  validate,
  taskController.getTask
);

router.patch(
  "/:taskId",
  [
    param("taskId").isMongoId().withMessage("Invalid task ID"),
    body("title").optional().trim().isLength({ min: 2, max: 200 }).withMessage("Title must be 2-200 characters"),
    body("description").optional().trim().isLength({ max: 2000 }).withMessage("Description cannot exceed 2000 characters"),
    body("assignedTo").optional().isMongoId().withMessage("Invalid assignee ID"),
    body("priority").optional().isIn(Task.PRIORITIES).withMessage(`Priority must be one of: ${Task.PRIORITIES.join(", ")}`),
    body("dueDate").optional().isISO8601().withMessage("Due date must be a valid date"),
    body("tags").optional().isArray().withMessage("Tags must be an array"),
  ],
  validate,
  taskController.updateTask
);

router.patch(
  "/:taskId/status",
  [
    param("taskId").isMongoId().withMessage("Invalid task ID"),
    body("status").isIn(Task.STATUSES).withMessage(`Status must be one of: ${Task.STATUSES.join(", ")}`),
    body("version").optional().isInt({ min: 0 }).withMessage("Version must be a non-negative integer"),
  ],
  validate,
  taskController.updateTaskStatus
);

router.delete(
  "/:taskId",
  [param("taskId").isMongoId().withMessage("Invalid task ID")],
  validate,
  taskController.deleteTask
);

module.exports = router;
