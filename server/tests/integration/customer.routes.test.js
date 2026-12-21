import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import app from "../../src/app.js";

describe("customer routes", () => {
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

  it("creates, retrieves, updates, and deletes a customer", async () => {
    const createResponse = await agent
      .post(`/api/v1/customers/${organizationId}`)
      .send({
        name: "Customer One",
        email: "customer.one@example.com",
        source: "referral",
      })
      .expect(201);
    const customerId = createResponse.body.data.customer._id;

    await agent
      .get(`/api/v1/customers/${organizationId}`)
      .expect(200)
      .expect(({ body }) => {
        expect(body.data.customers).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              name: "Customer One",
              email: "customer.one@example.com",
            }),
          ])
        );
      });

    await agent
      .patch(`/api/v1/customers/${organizationId}/${customerId}`)
      .send({ name: "Customer Updated" })
      .expect(200);

    await agent
      .delete(`/api/v1/customers/${organizationId}/${customerId}`)
      .expect(200);
  });

  it("rejects invalid customer data", async () => {
    await agent
      .post(`/api/v1/customers/${organizationId}`)
      .send({ name: "A" })
      .expect(400);
  });
});
