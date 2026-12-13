import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../../src/app.js";
import RefreshToken from "../../src/models/RefreshToken.js";
import User from "../../src/models/user.js";

describe("Auth API - Logout", () => {
  it("should logout successfully and revoke the refresh-token family", async () => {
    const userData = {
      name: "Logout Test User",
      email: "logout@example.com",
      password: "TestPassword123",
    };

    // Register
    await request(app)
      .post("/api/v1/auth/register")
      .send(userData);

    // Login
    const loginResponse = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: userData.email,
        password: userData.password,
      });

    const cookies = loginResponse.headers["set-cookie"];

    const refreshCookie = cookies.find((cookie) =>
      cookie.startsWith("refreshToken=")
    );

    expect(refreshCookie).toBeDefined();

    // Extract refresh token from cookie.
    const refreshToken = refreshCookie.split(";")[0].split("=")[1];

    // Verify refresh-token record exists and is active.
    const user = await User.findOne({
    email: userData.email,
    });

    const storedToken = await RefreshToken.findOne({
    user: user._id,
    });

    expect(storedToken).toBeDefined();

    const logoutResponse = await request(app)
      .post("/api/v1/auth/logout")
      .set("Cookie", cookies);

    expect(logoutResponse.status).toBe(200);
    expect(logoutResponse.body.message).toBe(
      "Logged out successfully"
    );

    // Verify the refresh-token family was revoked.
    const revokedToken = await RefreshToken.findOne({
      familyId: storedToken.familyId,
    });

    expect(revokedToken.revokedAt).not.toBeNull();

    // Verify both cookies are cleared.
    const clearedCookies = logoutResponse.headers["set-cookie"];

    expect(clearedCookies).toBeDefined();
    expect(clearedCookies.some((cookie) =>
      cookie.startsWith("accessToken=;")
    )).toBe(true);

    expect(clearedCookies.some((cookie) =>
      cookie.startsWith("refreshToken=;")
    )).toBe(true);
  });

  it("should logout successfully even without a refresh-token cookie", async () => {
    const response = await request(app)
      .post("/api/v1/auth/logout");

    expect(response.status).toBe(200);
    expect(response.body.message).toBe(
      "Logged out successfully"
    );
  });
});
