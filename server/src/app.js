import express from "express";
import helmet from "helmet";
import cors from "cors";
import { env } from "./config/env.js";
import pinoHttp from "pino-http";
import logger from "./config/logger.js";
import authRoutes from "./routes/auth.routes.js";
import errorHandler from "./middleware/error.middleware.js";
import organizationRoutes from "./routes/organization.routes.js";
import cookieParser from "cookie-parser";
import customerRoutes from "./routes/customer.routes.js";
import leadRoutes from "./routes/lead.routes.js";
import dealRoutes from "./routes/deal.routes.js";
import taskRoutes from "./routes/task.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import fileRoutes from "./routes/file.route.js";

const app = express();


app.use(helmet());

app.use(
  pinoHttp({
    logger,
  })
);


app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);

app.use(express.json());

app.use(cookieParser());

app.use("/api/v1/auth", authRoutes);

app.use("/api/v1/organizations", organizationRoutes);

app.use("/api/v1/customers", customerRoutes);

app.use("/api/v1/leads", leadRoutes);

app.use("/api/v1/deals", dealRoutes);

app.use("/api/v1/tasks", taskRoutes);

app.use("/api/v1/notifications", notificationRoutes);

app.use("/api/v1/files", fileRoutes);

app.use(errorHandler);


export default app;