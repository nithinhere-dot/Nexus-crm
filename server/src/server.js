import { createServer } from "node:http";

import app from "./app.js";
import { env } from "./config/env.js";
import logger from "./config/logger.js";
import connectDatabase from "./config/database.js";

const startServer = async () => {
  try {
    // Connect to MongoDB before starting the server
    await connectDatabase();

    const server = createServer(app);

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