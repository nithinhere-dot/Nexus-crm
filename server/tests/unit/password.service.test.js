import { beforeEach, describe, expect, it, vi } from "vitest";

import argon2 from "argon2";
import { hashPassword, verifyPassword } from "../../src/services/password.service.js";

vi.mock("argon2", () => ({
  default: {
    argon2id: "argon2id",
    hash: vi.fn(),
    verify: vi.fn(),
  },
}));

describe("password service", () => {
  beforeEach(() => vi.resetAllMocks());

  it("hashes a password with argon2id settings", async () => {
    argon2.hash.mockResolvedValue("hashed-password");

    await expect(hashPassword("Secret@123")).resolves.toBe("hashed-password");
    expect(argon2.hash).toHaveBeenCalledWith("Secret@123", {
      type: "argon2id",
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
  });

  it("verifies a password against a hash", async () => {
    argon2.verify.mockResolvedValue(true);

    await expect(
      verifyPassword("hashed-password", "Secret@123")
    ).resolves.toBe(true);
    expect(argon2.verify).toHaveBeenCalledWith(
      "hashed-password",
      "Secret@123"
    );
  });
});
