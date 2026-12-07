import { createHash, randomBytes, randomUUID } from "node:crypto";
import RefreshToken from "../models/RefreshToken.js";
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


    class RefreshTokenReuseError extends Error {
    constructor(familyId) {
      super("Refresh token reuse detected");
      this.name = "RefreshTokenReuseError";
      this.familyId = familyId;
      this.statusCode = 401;
    }
  }


  export const createRefreshToken = async (
    userId,
    familyId = randomUUID(),
    session = null
  ) => {
    const token = generateRefreshToken();
    const tokenHash = hashRefreshToken(token);

    const expiresAt = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000
    );

    await RefreshToken.create(
      [
        {
          user: userId,
          tokenHash,
          familyId,
          expiresAt,
        },
      ],
      session ? { session } : {}
    );

    return {
      token,
      familyId,
    };
  };



export const findRefreshTokenByHash = async (token, session = null) => {
  const tokenHash = hashRefreshToken(token);

  const query = RefreshToken.findOne({ tokenHash }).populate("user");

  if (session) {
    query.session(session);
  }

  return query;
};


export const rotateRefreshToken = async (token) => {
  const session = await mongoose.startSession();

  let result;

  try {
    await session.withTransaction(async () => {
      const storedToken = await findRefreshTokenByHash(token, session);

      if (!storedToken) {
        const error = new Error("Invalid refresh token");
        error.statusCode = 401;
        throw error;
      }

      if (storedToken.revokedAt) {
        throw new RefreshTokenReuseError(storedToken.familyId);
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
      //revoking the old refresh token and creating a new one in a transaction to prevent reuse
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
        throw new RefreshTokenReuseError(storedToken.familyId);
      }

      const { token: newRefreshToken } = await createRefreshToken(
        storedToken.user._id,
        storedToken.familyId,
        session
      );

      const newAccessToken = generateAccessToken(storedToken.user._id, storedToken.familyId);

      result = {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      };
    });
  } catch (error) {
    if (error instanceof RefreshTokenReuseError) {
      await revokeTokenFamily(error.familyId);
    }

    throw error;
  } finally {
    await session.endSession();
  }

  return result;
};



  export const revokeTokenFamily = async (familyId, session = null) => {
    await RefreshToken.updateMany(
      { familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
      session ? { session } : {}
    );
  };

  export const revokeAllUserTokens = async (userId, session = null) => {
    await RefreshToken.updateMany(
      { user: userId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
      session ? { session } : {}
    );
  };

  export const revokeRefreshToken = async (token) => {
  const storedToken = await findRefreshTokenByHash(token);

  if (!storedToken) {
    return;
  }

  await revokeTokenFamily(storedToken.familyId);
};


export const isSessionActive = async (userId, familyId) => {
  const activeSession = await RefreshToken.exists({
    user: userId,
    familyId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });

  return Boolean(activeSession);
};
