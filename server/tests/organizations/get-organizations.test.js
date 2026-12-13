import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../../src/app.js";
import User from "../../src/models/user.js";
import Organization from "../../src/models/Organization.js";
import Membership from "../../src/models/Membership.js";


describe("Organization API - Get My Organizations", () => {
  it("should return all active organizations belonging to the user", async () => {
    const userData = {
      name: "Organization List User",
      email: "org-list@example.com",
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

    // Create two organizations for this user.
    await request(app)
      .post("/api/v1/organizations")
      .set("Cookie", cookies)
      .send({ name: "First Organization" });

    await request(app)
      .post("/api/v1/organizations")
      .set("Cookie", cookies)
      .send({ name: "Second Organization" });

    const response = await request(app)
      .get("/api/v1/organizations")
      .set("Cookie", cookies);

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("success");
    expect(response.body.message).toBe(
      "Organizations retrieved successfully"
    );

    expect(response.body.data.organizations).toHaveLength(2);

    expect(
      response.body.data.organizations.map((org) => org.name)
    ).toEqual(
      expect.arrayContaining([
        "First Organization",
        "Second Organization",
      ])
    );

    expect(
      response.body.data.organizations.every(
        (org) => org.role === "owner"
      )
    ).toBe(true);
  });

  it("should exclude organizations with inactive memberships", async () => {
    const userData = {
      name: "Inactive Membership User",
      email: "inactive-membership@example.com",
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
      .send({ name: "Inactive Membership Organization" });

    const user = await User.findOne({
      email: userData.email,
    });

    await Membership.findOneAndUpdate(
      {
        user: user._id,
        organization: organizationResponse.body.data.organization.id,
      },
      {
        $set: { status: "suspended" },
      }
    );

    const response = await request(app)
      .get("/api/v1/organizations")
      .set("Cookie", cookies);

    expect(response.status).toBe(200);
    expect(response.body.data.organizations).toHaveLength(0);
  });

  it("should exclude inactive organizations", async () => {
    const userData = {
      name: "Inactive Organization User",
      email: "inactive-org@example.com",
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
      .send({ name: "Disabled Organization" });

    await Organization.findByIdAndUpdate(
      organizationResponse.body.data.organization.id,
      {
        $set: { isActive: false },
      }
    );

    const response = await request(app)
      .get("/api/v1/organizations")
      .set("Cookie", cookies);

    expect(response.status).toBe(200);
    expect(response.body.data.organizations).toHaveLength(0);
  });
});
