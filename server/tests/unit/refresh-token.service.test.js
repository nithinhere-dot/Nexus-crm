import { beforeEach, describe, expect, it, vi } from "vitest";

import mongoose from "mongoose";
import RefreshToken from "../../src/models/RefreshToken.js";
import {
  createRefreshToken,
  generateRefreshToken,
  hashRefreshToken,
  isSessionActive,
  revokeRefreshToken,
  revokeTokenFamily,
  revokeAllUserTokens,
} from "../../src/services/refresh-token.service.js";

vi.mock("node:crypto", () => ({
  randomBytes: vi.fn(() => ({ toString: () => "refresh-token" })),
  randomUUID: vi.fn(() => "family-1"),
  createHash: vi.fn(() => ({
    update: vi.fn().mockReturnThis(),
    digest: vi.fn(() => "token-hash"),
  })),
}));

vi.mock("mongoose", () => ({
  default: { startSession: vi.fn() },
}));

vi.mock("../../src/models/RefreshToken.js", () => ({
  default: {
    create: vi.fn(),
    updateMany: vi.fn(),
    exists: vi.fn(),
  },
}));

vi.mock("../../src/services/token.service.js", () => ({
  generateAccessToken: vi.fn(),
}));

describe("refresh-token service", () => {
  beforeEach(() => vi.resetAllMocks());

  it("generates and hashes a refresh token", () => {
    expect(generateRefreshToken()).toBe("refresh-token");
    expect(hashRefreshToken("refresh-token")).toBe("token-hash");
  });

  it("creates a refresh-token record", async () => {
    RefreshToken.create.mockResolvedValue([{}]);

    await expect(createRefreshToken("user-1")).resolves.toEqual({
      token: "refresh-token",
      familyId: "family-1",
    });
    expect(RefreshToken.create).toHaveBeenCalledOnce();
  });

  it("revokes a token family", async () => {
    RefreshToken.updateMany.mockResolvedValue({ modifiedCount: 2 });

    await revokeTokenFamily("family-1");
    expect(RefreshToken.updateMany).toHaveBeenCalledOnce();
  });

  it("revokes all user tokens", async () => {
    await revokeAllUserTokens("user-1");
    expect(RefreshToken.updateMany).toHaveBeenCalledOnce();
  });

  it("reports whether a session is active", async () => {
    RefreshToken.exists.mockResolvedValue({ _id: "token-1" });

    await expect(isSessionActive("user-1", "family-1")).resolves.toBe(true);
  });

  it("returns without change when revoking an unknown token", async () => {
    RefreshToken.findOne = vi.fn().mockReturnValue({
      populate: vi.fn().mockResolvedValue(null),
    });

    await expect(revokeRefreshToken("unknown")).resolves.toBeUndefined();
  });
});
