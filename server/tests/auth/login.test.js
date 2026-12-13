import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../../src/app.js";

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
