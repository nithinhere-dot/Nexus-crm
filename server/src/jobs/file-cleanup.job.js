import cron from "node-cron";

import {
  cleanupExpiredUploads,
  cleanupOrphanedObjects,
  retryFailedFileDeletions,
} from "../services/file.service.js";

export const initializeFileCleanupJobs = () => {
  // Run every 15 minutes.
  cron.schedule("*/15 * * * *", async () => {
    try {
      const expiredResult = await cleanupExpiredUploads();
      const retryResult = await retryFailedFileDeletions();

      console.info("File cleanup completed", {
        expiredUploads: expiredResult,
        deletionRetries: retryResult,
      });
    } catch (error) {
      console.error("File cleanup job failed:", error);
    }
  });

  // Run every day at 2:00 AM.
  cron.schedule("0 2 * * *", async () => {
    try {
      const result = await cleanupOrphanedObjects();

      console.info("Orphaned object cleanup completed:", result);
    } catch (error) {
      console.error("Orphaned object cleanup job failed:", error);
    }
  });
};