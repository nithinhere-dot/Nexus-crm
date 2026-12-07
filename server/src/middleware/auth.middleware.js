
import jwt from "jsonwebtoken";

import { env } from "../config/env.js";
import { isSessionActive } from "../services/refresh-token.service.js";

const authenticate = async (req, res, next) => {
  const token = req.cookies?.accessToken;

  if (!token) {
    return res.status(401).json({
      status: "error",
      message: "Authentication required",
    });
  }

  let payload;

  try {
    payload = jwt.verify(token, env.JWT_SECRET, {
      issuer: "nexus-crm",
      audience: "nexus-crm-client",
    });
  } catch (error) {
    return res.status(401).json({
      status: "error",
      message: "Invalid or expired authentication token",
    });
  }

  if (!payload.sub || !payload.sid) {
    return res.status(401).json({
      status: "error",
      message: "Invalid authentication token",
    });
  }

  const sessionActive = await isSessionActive(
    payload.sub,
    payload.sid
  );

  if (!sessionActive) {
    return res.status(401).json({
      status: "error",
      message: "Session has been revoked or expired",
    });
  }

  req.user = {
    id: payload.sub,
    sessionId: payload.sid,
  };

  next();
};

export default authenticate;
