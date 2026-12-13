
import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../../src/app.js";
import RefreshToken from "../../src/models/RefreshToken.js";
import User from "../../src/models/user.js";

describe("Auth API - Registration", () => {
  it("should register a new user successfully", async () => {
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Test User",
        email: "TEST@example.com",
        password: "TestPassword123",
      });

    expect(response.status).toBe(201);
    expect(response.body.status).toBe("success");
    expect(response.body.message).toBe(
      "Account created successfully"
    );

    expect(response.body.data.user).toMatchObject({
      name: "Test User",
      email: "test@example.com",
    });

    expect(response.body.data.user.password).toBeUndefined();
  });

  it("should reject duplicate email registration", async () => {
    const userData = {
      name: "Test User",
      email: "duplicate@example.com",
      password: "TestPassword123",
    };

    await request(app)
      .post("/api/v1/auth/register")
      .send(userData);

    const response = await request(app)
      .post("/api/v1/auth/register")
      .send(userData);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      "Email is already registered"
    );
  });

  it("should reject invalid registration data", async () => {
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "A",
        email: "invalid-email",
        password: "short",
      });

    expect(response.status).toBe(400);
    expect(response.body.status).toBe("error");
    expect(response.body.message).toBe("Validation failed");
  });
});

describe("Auth API - Login", () => {
  it("should login successfully and set authentication cookies", async () => {
    const userData = {
      name: "Login Test User",
      email: "login@example.com",
      password: "TestPassword123",
    };

    // Register the user first.
    await request(app)
      .post("/api/v1/auth/register")
      .send(userData);

    // Login.
    const response = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: userData.email,
        password: userData.password,
      });

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("success");
    expect(response.body.message).toBe("Login successful");

    expect(response.body.data.user).toMatchObject({
      name: userData.name,
      email: userData.email,
    });

    // Verify authentication cookies.
    const cookies = response.headers["set-cookie"];

    expect(cookies).toBeDefined();
    expect(cookies.some((cookie) =>
      cookie.startsWith("accessToken=")
    )).toBe(true);

    expect(cookies.some((cookie) =>
      cookie.startsWith("refreshToken=")
    )).toBe(true);

    expect(cookies.every((cookie) =>
      cookie.includes("HttpOnly")
    )).toBe(true);
  });

  it("should reject login with an incorrect password", async () => {
    await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Login Test User",
        email: "wrong-password@example.com",
        password: "TestPassword123",
      });

    const response = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: "wrong-password@example.com",
        password: "WrongPassword123",
      });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe(
      "Invalid email or password"
    );
  });

  it("should reject login with an unregistered email", async () => {
    const response = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: "unknown@example.com",
        password: "TestPassword123",
      });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe(
      "Invalid email or password"
    );
  });
});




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
