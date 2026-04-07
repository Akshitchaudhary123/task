const express = require("express");
const { body, query, param } = require("express-validator");
const workspaceController = require("../controllers/workspaceController");
const { authenticate } = require("../middlewares/auth");
const { loadWorkspace, requireRole } = require("../middlewares/workspaceAccess");
const { validate } = require("../middlewares/validate");

const router = express.Router();

router.use(authenticate);

router.post(
  "/",
  [
    body("name").trim().isLength({ min: 2, max: 100 }).withMessage("Workspace name must be 2-100 characters"),
    body("description").optional().trim().isLength({ max: 500 }).withMessage("Description cannot exceed 500 characters"),
  ],
  validate,
  workspaceController.createWorkspace
);

router.get(
  "/",
  [
    query("page").optional().isInt({ min: 1 }).withMessage("Page must be a positive integer"),
    query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("Limit must be between 1 and 100"),
  ],
  validate,
  workspaceController.getWorkspaces
);

router.get("/:workspaceId", [param("workspaceId").isMongoId().withMessage("Invalid workspace ID")], validate, loadWorkspace, workspaceController.getWorkspace);

router.patch(
  "/:workspaceId",
  [
    param("workspaceId").isMongoId().withMessage("Invalid workspace ID"),
    body("name").optional().trim().isLength({ min: 2, max: 100 }).withMessage("Name must be 2-100 characters"),
    body("description").optional().trim().isLength({ max: 500 }).withMessage("Description cannot exceed 500 characters"),
  ],
  validate,
  loadWorkspace,
  requireRole("owner", "admin"),
  workspaceController.updateWorkspace
);

router.delete(
  "/:workspaceId",
  [param("workspaceId").isMongoId().withMessage("Invalid workspace ID")],
  validate,
  loadWorkspace,
  requireRole("owner"),
  workspaceController.deleteWorkspace
);

router.post(
  "/:workspaceId/members",
  [
    param("workspaceId").isMongoId().withMessage("Invalid workspace ID"),
    body("email").isEmail().normalizeEmail().withMessage("Valid email is required"),
    body("role").optional().isIn(["admin", "member", "viewer"]).withMessage("Role must be admin, member, or viewer"),
  ],
  validate,
  loadWorkspace,
  requireRole("owner", "admin"),
  workspaceController.addMember
);

router.delete(
  "/:workspaceId/members/:memberId",
  [
    param("workspaceId").isMongoId().withMessage("Invalid workspace ID"),
    param("memberId").isMongoId().withMessage("Invalid member ID"),
  ],
  validate,
  loadWorkspace,
  requireRole("owner", "admin"),
  workspaceController.removeMember
);

router.patch(
  "/:workspaceId/members/:memberId/role",
  [
    param("workspaceId").isMongoId().withMessage("Invalid workspace ID"),
    param("memberId").isMongoId().withMessage("Invalid member ID"),
    body("role").isIn(["admin", "member", "viewer"]).withMessage("Role must be admin, member, or viewer"),
  ],
  validate,
  loadWorkspace,
  requireRole("owner"),
  workspaceController.updateMemberRole
);

router.get(
  "/:workspaceId/activity",
  [param("workspaceId").isMongoId().withMessage("Invalid workspace ID")],
  validate,
  loadWorkspace,
  workspaceController.getWorkspaceActivity
);

module.exports = router;
