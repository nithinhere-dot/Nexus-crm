
import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../../src/app.js";
import RefreshToken from "../../src/models/RefreshToken.js";
import User from "../../src/models/user.js";

describe("Auth API - Refresh Token", () => {
  it("should refresh tokens successfully", async () => {
    const userData = {
      name: "Refresh Test User",
      email: "refresh@example.com",
      password: "TestPassword123",
    };

    await request(app)
      .post("/api/v1/auth/register")
      .send(userData);

    const loginResponse = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: userData.email,
        password: userData.password,
      });

    const loginCookies = loginResponse.headers["set-cookie"];

    const refreshResponse = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", loginCookies);

    expect(refreshResponse.status).toBe(200);
    expect(refreshResponse.body.status).toBe("success");
    expect(refreshResponse.body.message).toBe(
      "Tokens refreshed successfully"
    );

    const refreshedCookies = refreshResponse.headers["set-cookie"];

    expect(refreshedCookies).toBeDefined();
    expect(
      refreshedCookies.some((cookie) => cookie.startsWith("accessToken="))
    ).toBe(true);
    expect(
      refreshedCookies.some((cookie) => cookie.startsWith("refreshToken="))
    ).toBe(true);
    expect(
      refreshedCookies.every((cookie) => cookie.includes("HttpOnly"))
    ).toBe(true);
  });

  it("should reject refresh requests without a refresh-token cookie", async () => {
    const response = await request(app)
      .post("/api/v1/auth/refresh");

    expect(response.status).toBe(401);
    expect(response.body.status).toBe("error");
    expect(response.body.message).toBe("Refresh token is required");
  });
});

describe("Auth API - Refresh Token Rotation", () => {
  it("should revoke the old refresh token and store a new active token", async () => {
    const userData = {
      name: "Rotation Test User",
      email: "rotation@example.com",
      password: "TestPassword123",
    };

    await request(app)
      .post("/api/v1/auth/register")
      .send(userData);

    const loginResponse = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: userData.email,
        password: userData.password,
      });

    const loginCookies = loginResponse.headers["set-cookie"];

    const user = await User.findOne({
      email: userData.email,
    });

    const oldToken = await RefreshToken.findOne({
      user: user._id,
      revokedAt: null,
    });

    expect(oldToken).toBeDefined();

    const refreshResponse = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", loginCookies);

    expect(refreshResponse.status).toBe(200);

    const oldTokenAfterRefresh = await RefreshToken.findById(
      oldToken._id
    );

    expect(oldTokenAfterRefresh.revokedAt).not.toBeNull();

    const activeTokens = await RefreshToken.find({
      user: user._id,
      revokedAt: null,
    });

    expect(activeTokens).toHaveLength(1);
    expect(activeTokens[0].familyId).toBe(oldToken.familyId);
  });

  it("should reject reuse of an old refresh token", async () => {
    const userData = {
      name: "Reuse Test User",
      email: "reuse@example.com",
      password: "TestPassword123",
    };

    await request(app)
      .post("/api/v1/auth/register")
      .send(userData);

    const loginResponse = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: userData.email,
        password: userData.password,
      });

    const loginCookies = loginResponse.headers["set-cookie"];

    const user = await User.findOne({
      email: userData.email,
    });

    const oldToken = await RefreshToken.findOne({
      user: user._id,
      revokedAt: null,
    });

    // First refresh: old token gets rotated.
    const firstRefresh = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", loginCookies);

    expect(firstRefresh.status).toBe(200);

    // Second refresh: reuse the old token.
    const secondRefresh = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", loginCookies);

    expect(secondRefresh.status).toBe(401);

    // Reuse detection should revoke the entire token family.
    const remainingActiveTokens = await RefreshToken.find({
      familyId: oldToken.familyId,
      revokedAt: null,
    });

    expect(remainingActiveTokens).toHaveLength(0);
  });
});

describe("Auth API - Concurrent Refresh", () => {
  it("should prevent concurrent reuse of the same refresh token", async () => {
    const userData = {
      name: "Concurrent Test User",
      email: "concurrent@example.com",
      password: "TestPassword123",
    };

    await request(app)
      .post("/api/v1/auth/register")
      .send(userData);

    const loginResponse = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: userData.email,
        password: userData.password,
      });

    const loginCookies = loginResponse.headers["set-cookie"];

    const user = await User.findOne({
      email: userData.email,
    });

    const storedToken = await RefreshToken.findOne({
      user: user._id,
      revokedAt: null,
    });

    expect(storedToken).toBeDefined();

    // Send both refresh requests simultaneously.
    const responses = await Promise.all([
      request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", loginCookies),

      request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", loginCookies),
    ]);

    const successfulResponses = responses.filter(
      (response) => response.status === 200
    );

    const failedResponses = responses.filter(
      (response) => response.status === 401
    );

    expect(successfulResponses).toHaveLength(1);
    expect(failedResponses).toHaveLength(1);

    // Reuse detection should revoke the entire token family.
    const activeTokens = await RefreshToken.find({
      familyId: storedToken.familyId,
      revokedAt: null,
    });

    expect(activeTokens).toHaveLength(0);
  });
});