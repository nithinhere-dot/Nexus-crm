import pino from "pino";
import { env } from "./env.js";

const logger = pino({
  level: env.NODE_ENV === "production" ? "info" : "debug",

  redact: {
    paths: [
      "req.headers.cookie",
      "req.headers.authorization",
      "res.headers.set-cookie",
    ],
    censor: "[REDACTED]",
  },
});

export default logger;