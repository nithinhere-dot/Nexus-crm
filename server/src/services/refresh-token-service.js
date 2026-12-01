import { createHash, randomBytes } from "node:crypto";
import RefreshToken from "../models/RefreshToken.js";
import { createHash, randomBytes, randomUUID } from "node:crypto";

// Generate a secure random refresh token
export const generateRefreshToken = () => {
  return randomBytes(64).toString("base64url");
};

// Convert the refresh token into a SHA-256 hash
export const hashRefreshToken = (token) => {
  return createHash("sha256")
    .update(token)
    .digest("hex");
};


export const createRefreshToken = async (userId, familyId = randomUUID()) => {
  const token = generateRefreshToken();

  const tokenHash = hashRefreshToken(token);

  const expiresAt = new Date(
    Date.now() + 7 * 24 * 60 * 60 * 1000
  );

  await RefreshToken.create({
    user: userId,
    tokenHash,
    familyId,
    expiresAt,
  });

  return {
    token,
    familyId,
  };
};

export const findValidRefreshToken = async (token) => {
  const tokenHash = hashRefreshToken(token);

  const storedToken = await RefreshToken.findOne({
    tokenHash,
    expiresAt: { $gt: new Date() },
    revokedAt: null,
  });

  return storedToken;
};

