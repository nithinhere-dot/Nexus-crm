import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import app from "../../src/app.js";

describe("lead routes", () => {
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

  it("creates, updates, lists, and deletes a lead", async () => {
    const createResponse = await agent
      .post(`/api/v1/leads/${organizationId}`)
      .send({
        name: "Lead One",
        email: "lead.one@example.com",
        status: "new",
      })
      .expect(201);
    const leadId = createResponse.body.data.lead._id;

    await agent.get(`/api/v1/leads/${organizationId}`).expect(200);
    await agent
      .patch(`/api/v1/leads/${organizationId}/${leadId}`)
      .send({ name: "Lead Updated" })
      .expect(200);
    await agent
      .delete(`/api/v1/leads/${organizationId}/${leadId}`)
      .expect(200);
  });
});
