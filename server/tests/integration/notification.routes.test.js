import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import app from "../../src/app.js";

describe("notification routes", () => {
  const agent = request.agent(app);
  let organizationId;

  beforeEach(async () => {
    await agent.post("/api/v1/auth/register").send({
      name: "Route Tester",
      email: "route-tester@example.com",
      password: "RouteTest@123",
    }).expect(201);
    await agent.post("/api/v1/auth/login").send({
      email: "route-tester@example.com",
      password: "RouteTest@123",
    }).expect(200);
    const response = await agent.post("/api/v1/organizations").send({
      name: "Route Test CRM",
    }).expect(201);
    organizationId = response.body.data.organization.id;
  });

  it("lists notifications, unread count, and marks all as read", async () => {
    await agent
      .get(`/api/v1/notifications/${organizationId}`)
      .expect(200);

    await agent
      .get(`/api/v1/notifications/${organizationId}/unread-count`)
      .expect(200);

    await agent
      .patch(`/api/v1/notifications/${organizationId}/read-all`)
      .expect(200);
  });
});
