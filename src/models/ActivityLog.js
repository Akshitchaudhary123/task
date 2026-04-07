const mongoose = require("mongoose");

const activityLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      enum: [
        "user.registered",
        "user.login",
        "user.logout",
        "workspace.created",
        "workspace.updated",
        "workspace.deleted",
        "workspace.member_added",
        "workspace.member_removed",
        "workspace.member_role_changed",
        "task.created",
        "task.updated",
        "task.status_changed",
        "task.assigned",
        "task.deleted",
      ],
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      default: null,
    },
    target: {
      type: String,
      default: null,
    },
    targetModel: {
      type: String,
      enum: ["User", "Workspace", "Task", null],
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    ipAddress: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: function (doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

activityLogSchema.index({ actor: 1, createdAt: -1 });
activityLogSchema.index({ workspace: 1, createdAt: -1 });
activityLogSchema.index({ action: 1 });
activityLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7776000 });

module.exports = mongoose.model("ActivityLog", activityLogSchema);
