const Bull = require("bull");
const ActivityLog = require("../models/ActivityLog");
const logger = require("../utils/logger");

let activityQueue = null;

const getQueue = () => {
  if (activityQueue) return activityQueue;

  const redisConfig = {
    host: process.env.REDIS_HOST || "localhost",
    port: parseInt(process.env.REDIS_PORT) || 6379,
    password: process.env.REDIS_PASSWORD || undefined,
    maxRetriesPerRequest: 1,
    enableReadyCheck: false,
    lazyConnect: true,
  };

  activityQueue = new Bull("activity-logs", {
    redis: redisConfig,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: "exponential", delay: 2000 },
      removeOnComplete: 100,
      removeOnFail: 50,
    },
  });

  activityQueue.process(async (job) => {
    const { action, actor, workspace, target, targetModel, metadata, ipAddress } = job.data;

    await ActivityLog.create({
      action,
      actor,
      workspace: workspace || null,
      target: target || null,
      targetModel: targetModel || null,
      metadata: metadata || {},
      ipAddress: ipAddress || null,
    });

    logger.debug(`Activity logged: ${action} by ${actor}`);
  });

  activityQueue.on("failed", (job, err) => {
    logger.error(`Activity job ${job.id} failed: ${err.message}`);
  });

  activityQueue.on("error", (err) => {
    logger.warn(`Activity queue error: ${err.message}`);
  });

  return activityQueue;
};

const logActivity = async (data) => {
  try {
    const queue = getQueue();
    await queue.add(data, { priority: 10 });
  } catch (err) {
    logger.warn(`Failed to queue activity log, writing directly: ${err.message}`);
    try {
      await ActivityLog.create({
        action: data.action,
        actor: data.actor,
        workspace: data.workspace || null,
        target: data.target || null,
        targetModel: data.targetModel || null,
        metadata: data.metadata || {},
        ipAddress: data.ipAddress || null,
      });
    } catch (dbErr) {
      logger.error(`Failed to write activity log directly: ${dbErr.message}`);
    }
  }
};

module.exports = { logActivity, getQueue };
