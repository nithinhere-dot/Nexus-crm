
import jwt from "jsonwebtoken";

import { env } from "../config/env.js";

export const generateAccessToken = (userId) => {
  return jwt.sign(
    {
      sub: userId.toString(),
    },
    env.JWT_SECRET,
    {
      expiresIn: "15m",
      issuer: "nexus-crm",
      audience: "nexus-crm-client",
    }
  );
};
