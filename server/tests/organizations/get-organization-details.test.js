import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../../src/app.js";
import User from "../../src/models/user.js";
import Organization from "../../src/models/Organization.js";
import Membership from "../../src/models/Membership.js";


describe("Organization API - Get Organization Details", () => {
  it("should return organization details for an active member", async () => {
    const userData = {
      name: "Details Test User",
      email: "details@example.com",
      password: "TestPassword123",
    };

    await request(app)
      .post("/api/v1/auth/register")
      .send(userData);

    const loginResponse = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: userData.email,
        password: userData.password,
      });

    const cookies = loginResponse.headers["set-cookie"];

    const organizationResponse = await request(app)
      .post("/api/v1/organizations")
      .set("Cookie", cookies)
      .send({
        name: "Details Technologies",
      });

    const organizationId =
      organizationResponse.body.data.organization.id;

    const response = await request(app)
      .get(`/api/v1/organizations/${organizationId}`)
      .set("Cookie", cookies);

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("success");

    expect(response.body.data.organization).toMatchObject({
      id: organizationId,
      name: "Details Technologies",
      slug: "details-technologies",
    });

    expect(response.body.data.membership).toMatchObject({
      role: "owner",
      status: "active",
    });
  });

  it("should reject access from a non-member", async () => {
    const firstUser = {
      name: "Organization Owner",
      email: "owner-details@example.com",
      password: "TestPassword123",
    };

    const secondUser = {
      name: "Non Member",
      email: "nonmember-details@example.com",
      password: "TestPassword123",
    };

    await request(app)
      .post("/api/v1/auth/register")
      .send(firstUser);

    await request(app)
      .post("/api/v1/auth/register")
      .send(secondUser);

    const ownerLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: firstUser.email,
        password: firstUser.password,
      });

    const nonMemberLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: secondUser.email,
        password: secondUser.password,
      });

    const organizationResponse = await request(app)
      .post("/api/v1/organizations")
      .set("Cookie", ownerLogin.headers["set-cookie"])
      .send({
        name: "Private Organization",
      });

    const organizationId =
      organizationResponse.body.data.organization.id;

    const response = await request(app)
      .get(`/api/v1/organizations/${organizationId}`)
      .set("Cookie", nonMemberLogin.headers["set-cookie"]);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Organization not found");
  });

  it("should reject access to an inactive organization", async () => {
    const userData = {
      name: "Inactive Details User",
      email: "inactive-details@example.com",
      password: "TestPassword123",
    };

    await request(app)
      .post("/api/v1/auth/register")
      .send(userData);

    const loginResponse = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: userData.email,
        password: userData.password,
      });

    const cookies = loginResponse.headers["set-cookie"];

    const organizationResponse = await request(app)
      .post("/api/v1/organizations")
      .set("Cookie", cookies)
      .send({
        name: "Inactive Details Organization",
      });

    const organizationId =
      organizationResponse.body.data.organization.id;

    await Organization.findByIdAndUpdate(organizationId, {
      $set: { isActive: false },
    });

    const response = await request(app)
      .get(`/api/v1/organizations/${organizationId}`)
      .set("Cookie", cookies);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Organization not found");
  });

  it("should reject an invalid organization ID", async () => {
    const userData = {
      name: "Invalid ID User",
      email: "invalid-id@example.com",
      password: "TestPassword123",
    };

    await request(app)
      .post("/api/v1/auth/register")
      .send(userData);

    const loginResponse = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: userData.email,
        password: userData.password,
      });

    const response = await request(app)
      .get("/api/v1/organizations/invalid-id")
      .set("Cookie", loginResponse.headers["set-cookie"]);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid organization ID");
  });
});
