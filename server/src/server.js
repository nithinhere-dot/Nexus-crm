
import { createServer } from "node:http";

import app from "./app.js";
import { env } from "./config/env.js";
import logger from "./config/logger.js";
import connectDatabase from "./config/database.js";
import { initializeSocketServer } from "./socket/socket.server.js";
import { initializeFileCleanupJobs } from "./jobs/file-cleanup.job.js";

const startServer = async () => {
  try {
    await connectDatabase();

    const server = createServer(app);

    // Initialize the socket server
    initializeSocketServer(server);

    // Initialize file cleanup jobs
    initializeFileCleanupJobs();

    server.listen(env.PORT, () => {
      logger.info(
        { port: env.PORT },
        "Nexus CRM server started successfully"
      );
    });
  } catch (error) {
    logger.fatal(
      { err: error },
      "Failed to start Nexus CRM server"
    );

    process.exit(1);
  }
};

startServer();
