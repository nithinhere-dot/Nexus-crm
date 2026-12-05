import { createHash, randomBytes } from "node:crypto";
import RefreshToken from "../models/RefreshToken.js";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { generateAccessToken } from "./token.service.js";
import mongoose from "mongoose";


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
  }).populate("user");

  return storedToken;
};



export const findRefreshTokenByHash = async (token) => {
  const tokenHash = hashRefreshToken(token);

  return RefreshToken.findOne({
    tokenHash,
  }).populate("user");
};



export const rotateRefreshToken = async (token) => {
  const session = await mongoose.startSession();

  let result;

  try {
    await session.withTransaction(async () => {
      const storedToken = await findRefreshTokenByHash(token);

      if (!storedToken) {
        const error = new Error("Invalid refresh token");
        error.statusCode = 401;
        throw error;
      }

      if (storedToken.revokedAt) {
        await revokeTokenFamily(storedToken.familyId, session);

        const error = new Error("Refresh token reuse detected");
        error.statusCode = 401;
        throw error;
      }

      if (storedToken.expiresAt <= new Date()) {
        const error = new Error("Refresh token expired");
        error.statusCode = 401;
        throw error;
      }

      if (!storedToken.user || !storedToken.user.isActive) {
        const error = new Error("Invalid refresh token");
        error.statusCode = 401;
        throw error;
      }

      const revokedToken = await RefreshToken.findOneAndUpdate(
        {
          _id: storedToken._id,
          revokedAt: null,
        },
        {
          $set: { revokedAt: new Date() },
        },
        {
          new: true,
          session,
        }
      );

      if (!revokedToken) {
        const error = new Error("Refresh token already used");
        error.statusCode = 401;
        throw error;
      }

      const { token: newRefreshToken } = await createRefreshToken(
        storedToken.user._id,
        storedToken.familyId,
        session
      );

      const newAccessToken = generateAccessToken(storedToken.user._id);

      result = {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      };
    });
  } finally {
    await session.endSession();
  }

  return result;
};



export const revokeTokenFamily = async (familyId) => {
  await RefreshToken.updateMany(
    {
      familyId,
      revokedAt: null,
    },
    {
      $set: { revokedAt: new Date() },
    }
  );
};

export const revokeAllUserTokens = async (userId) => {
  await RefreshToken.updateMany(
    {
      user: userId,
      revokedAt: null,
    },
    {
      $set: { revokedAt: new Date() },
    }
  );
};