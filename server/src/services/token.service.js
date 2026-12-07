
import jwt from "jsonwebtoken";

import { env } from "../config/env.js";

export const generateAccessToken = (userId, familyId) => {
  return jwt.sign(
    {
      sid: familyId,
    },
    env.JWT_SECRET,
    {
      subject: userId.toString(),
      expiresIn: "15m",
      issuer: "nexus-crm",
      audience: "nexus-crm-client",
    }
  );
};
