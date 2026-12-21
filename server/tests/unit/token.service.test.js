import { beforeEach, describe, expect, it, vi } from "vitest";

import jwt from "jsonwebtoken";
import { generateAccessToken } from "../../src/services/token.service.js";

vi.mock("jsonwebtoken", () => ({
  default: { sign: vi.fn() },
}));

vi.mock("../../src/config/env.js", () => ({
  env: { JWT_SECRET: "test-secret" },
}));

describe("token service", () => {
  beforeEach(() => vi.resetAllMocks());

  it("generates an access token for the user and session family", () => {
    jwt.sign.mockReturnValue("access-token");

    expect(generateAccessToken("user-1", "family-1")).toBe("access-token");
    expect(jwt.sign).toHaveBeenCalledWith(
      { sid: "family-1" },
      "test-secret",
      {
        subject: "user-1",
        expiresIn: "15m",
        issuer: "nexus-crm",
        audience: "nexus-crm-client",
      }
    );
  });

  it("stringifies an ObjectId-like user id", () => {
    const userId = { toString: () => "object-id-1" };
    jwt.sign.mockReturnValue("access-token");

    generateAccessToken(userId, "family-1");

    expect(jwt.sign.mock.calls[0][2].subject).toBe("object-id-1");
  });
});
