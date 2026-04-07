const express = require("express");
const authRoutes = require("./auth.routes");
const workspaceRoutes = require("./workspace.routes");
const taskRoutes = require("./task.routes");

const router = express.Router();

router.get("/health", (req, res) => {
  res.json({ success: true, message: "API is running", timestamp: new Date().toISOString() });
});

router.use("/auth", authRoutes);
router.use("/workspaces", workspaceRoutes);
router.use("/workspaces/:workspaceId/tasks", taskRoutes);

module.exports = router;
