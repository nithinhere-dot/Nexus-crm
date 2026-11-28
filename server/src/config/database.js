import mongoose from "mongoose";

import { env } from "./env.js";
import logger from "./logger.js";

const connectDatabase = async () => {
  await mongoose.connect(env.MONGODB_URI);

  logger.info("MongoDB connected successfully");
};

export default connectDatabase;