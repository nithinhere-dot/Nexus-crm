import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import app from "../../src/app.js";

describe("auth routes", () => {
  const agent = request.agent(app);

  beforeEach(async () => {
    await agent
      .post("/api/v1/auth/register")
      .send({
        name: "Route Tester",
        email: "route-tester@example.com",
        password: "RouteTest@123",
      })
      .expect(201);

    await agent
      .post("/api/v1/auth/login")
      .send({
        email: "route-tester@example.com",
        password: "RouteTest@123",
      })
      .expect(200);
  });

  it("rejects invalid registration data", async () => {
    await request(app)
      .post("/api/v1/auth/register")
      .send({ name: "A", email: "invalid", password: "short" })
      .expect(400)
      .expect(({ body }) => {
        expect(body.status).toBe("error");
        expect(body.message).toBe("Validation failed");
      });
  });

  it("rejects duplicate registration", async () => {
    await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Route Tester",
        email: "route-tester@example.com",
        password: "RouteTest@123",
      })
      .expect(409);
  });

  it("returns the protected auth user", async () => {
    await agent
      .get("/api/v1/auth/protected")
      .expect(200)
      .expect(({ body }) => {
        expect(body.status).toBe("success");
        expect(body.userId).toBeDefined();
      });
  });

  it("returns the current user", async () => {
    await agent
      .get("/api/v1/auth/me")
      .expect(200)
      .expect(({ body }) => {
        expect(body.data.user.email).toBe("route-tester@example.com");
      });
  });

  it("refreshes tokens and logs out", async () => {
    await agent
      .post("/api/v1/auth/refresh")
      .expect(200)
      .expect(({ body }) => {
        expect(body.message).toBe("Tokens refreshed successfully");
      });

    await agent
      .post("/api/v1/auth/logout")
      .expect(200)
      .expect(({ body }) => {
        expect(body.message).toBe("Logged out successfully");
      });
  });

  it("requires authentication for protected route groups", async () => {
    const routes = [
      "/api/v1/organizations",
      "/api/v1/customers/507f1f77bcf86cd799439011",
      "/api/v1/leads/507f1f77bcf86cd799439011",
      "/api/v1/deals/507f1f77bcf86cd799439011",
      "/api/v1/tasks/507f1f77bcf86cd799439011",
      "/api/v1/notifications/507f1f77bcf86cd799439011",
    ];

    for (const url of routes) {
      await request(app)
        .get(url)
        .expect(401)
        .expect(({ body }) => {
          expect(body.message).toBe("Authentication required");
        });
    }
  });
});
