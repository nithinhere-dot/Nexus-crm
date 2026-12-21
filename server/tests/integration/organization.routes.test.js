import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import app from "../../src/app.js";

describe("organization routes", () => {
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

  it("creates and retrieves an organization", async () => {
    await agent
      .get("/api/v1/organizations")
      .expect(200)
      .expect(({ body }) => {
        expect(body.data.organizations).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              id: organizationId,
              name: "Route Test CRM",
            }),
          ])
        );
      });

    await agent
      .get(`/api/v1/organizations/${organizationId}`)
      .expect(200);
  });

  it("lists organization members", async () => {
    await agent
      .get(`/api/v1/organizations/${organizationId}/members`)
      .expect(200);
  });
});
