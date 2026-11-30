
import jwt from "jsonwebtoken";

import { env } from "../config/env.js";

const authenticate = (req, res, next) => {
  try {
    const token = req.cookies?.accessToken;

    if (!token) {
      return res.status(401).json({
        status: "error",
        message: "Authentication required",
      });
    }

    const payload = jwt.verify(token, env.JWT_SECRET, {
      issuer: "nexus-crm",
      audience: "nexus-crm-client",
    });

    req.user = {
      id: payload.sub,
    };

    next();
  } catch (error) {
    return res.status(401).json({
      status: "error",
      message: "Invalid or expired authentication token",
    });
  }
};

export default authenticate;
