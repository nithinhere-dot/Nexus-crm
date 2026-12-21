import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import app from "../../src/app.js";

describe("task routes", () => {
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

  it("creates, updates status, lists, and deletes a task", async () => {
    const createResponse = await agent
      .post(`/api/v1/tasks/${organizationId}`)
      .send({
        title: "Follow up with customer",
        priority: "medium",
      })
      .expect(201);
    const taskId = createResponse.body.data.task._id;

    await agent.get(`/api/v1/tasks/${organizationId}`).expect(200);
    await agent
      .patch(`/api/v1/tasks/${organizationId}/${taskId}/status`)
      .send({ status: "completed" })
      .expect(200);
    await agent
      .delete(`/api/v1/tasks/${organizationId}/${taskId}`)
      .expect(200);
  });
});
