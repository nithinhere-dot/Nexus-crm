
import logger from "../config/logger.js";

const errorHandler = (err, req, res, next) => {
  // Convert MongoDB duplicate-key errors into HTTP 409.
  if (err.code === 11000) {
    err.statusCode = 409;
    err.message = "Email is already registered";
  }

  const statusCode =
    Number.isInteger(err.statusCode) &&
    err.statusCode >= 400 &&
    err.statusCode < 500
      ? err.statusCode
      : 500;

  // Log expected client errors as warnings, unexpected errors as errors.
  const log = statusCode < 500 ? logger.warn.bind(logger) : logger.error.bind(logger);

  log(
    {
      err,
      method: req.method,
      url: req.originalUrl,
    },
    "Request failed"
  );

  res.status(statusCode).json({
    status: "error",
    message:
      statusCode < 500 ? err.message : "Internal server error",
  });
};

export default errorHandler;
