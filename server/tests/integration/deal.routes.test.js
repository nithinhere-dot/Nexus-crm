import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import app from "../../src/app.js";

describe("deal routes", () => {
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

  it("creates, updates, lists, and deletes a deal", async () => {
    const customerResponse = await agent
      .post(`/api/v1/customers/${organizationId}`)
      .send({ name: "Deal Customer" })
      .expect(201);
    const customerId = customerResponse.body.data.customer._id;

    const createResponse = await agent
      .post(`/api/v1/deals/${organizationId}`)
      .send({
        title: "Enterprise Deal",
        customer: customerId,
        value: 15000,
      })
      .expect(201);
    const dealId = createResponse.body.data.deal._id;

    await agent.get(`/api/v1/deals/${organizationId}`).expect(200);
    await agent
      .patch(`/api/v1/deals/${organizationId}/${dealId}`)
      .send({ value: 18000 })
      .expect(200);
    await agent
      .delete(`/api/v1/deals/${organizationId}/${dealId}`)
      .expect(200);
  });
});
