import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../../src/app.js";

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