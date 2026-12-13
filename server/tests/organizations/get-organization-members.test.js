import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../../src/app.js";
import User from "../../src/models/user.js";
import Organization from "../../src/models/Organization.js";
import Membership from "../../src/models/Membership.js";


describe("Organization API - Get Organization Members", () => {
  it("should return active members of the organization", async () => {
    const ownerData = {
      name: "Organization Owner",
      email: "members-owner@example.com",
      password: "TestPassword123",
    };

    const memberData = {
      name: "Organization Member",
      email: "members-user@example.com",
      password: "TestPassword123",
    };

    await request(app)
      .post("/api/v1/auth/register")
      .send(ownerData);

    await request(app)
      .post("/api/v1/auth/register")
      .send(memberData);

    const ownerLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: ownerData.email,
        password: ownerData.password,
      });

    const organizationResponse = await request(app)
      .post("/api/v1/organizations")
      .set("Cookie", ownerLogin.headers["set-cookie"])
      .send({
        name: "Members Test Organization",
      });

    const organizationId =
      organizationResponse.body.data.organization.id;

    const owner = await User.findOne({
      email: ownerData.email,
    });

    const member = await User.findOne({
      email: memberData.email,
    });

    await Membership.create({
      user: member._id,
      organization: organizationId,
      role: "salesperson",
      status: "active",
    });

    const response = await request(app)
      .get(`/api/v1/organizations/${organizationId}/members`)
      .set("Cookie", ownerLogin.headers["set-cookie"]);

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("success");
    expect(response.body.results).toBe(2);

    expect(response.body.data.members).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          userId: owner._id.toString(),
          name: ownerData.name,
          email: ownerData.email,
          role: "owner",
        }),
        expect.objectContaining({
          userId: member._id.toString(),
          name: memberData.name,
          email: memberData.email,
          role: "salesperson",
        }),
      ])
    );
  });

  it("should exclude suspended memberships", async () => {
    const userData = {
      name: "Suspended Member Owner",
      email: "suspended-owner@example.com",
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

    const organizationResponse = await request(app)
      .post("/api/v1/organizations")
      .set("Cookie", loginResponse.headers["set-cookie"])
      .send({
        name: "Suspended Member Organization",
      });

    const organizationId =
      organizationResponse.body.data.organization.id;

    const owner = await User.findOne({
      email: userData.email,
    });

    const suspendedUser = await User.create({
      name: "Suspended User",
      email: "suspended-user@example.com",
      password: "TestPassword123",
    });

    await Membership.create({
      user: suspendedUser._id,
      organization: organizationId,
      role: "salesperson",
      status: "suspended",
    });

    const response = await request(app)
      .get(`/api/v1/organizations/${organizationId}/members`)
      .set("Cookie", loginResponse.headers["set-cookie"]);

    expect(response.status).toBe(200);
    expect(response.body.results).toBe(1);

    expect(response.body.data.members).toEqual([
      expect.objectContaining({
        userId: owner._id.toString(),
        role: "owner",
      }),
    ]);
  });

  it("should exclude inactive users", async () => {
    const userData = {
      name: "Inactive User Owner",
      email: "inactive-user-owner@example.com",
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

    const organizationResponse = await request(app)
      .post("/api/v1/organizations")
      .set("Cookie", loginResponse.headers["set-cookie"])
      .send({
        name: "Inactive User Organization",
      });

    const organizationId =
      organizationResponse.body.data.organization.id;

    const inactiveUser = await User.create({
      name: "Inactive User",
      email: "inactive-user@example.com",
      password: "TestPassword123",
      isActive: false,
    });

    await Membership.create({
      user: inactiveUser._id,
      organization: organizationId,
      role: "salesperson",
      status: "active",
    });

    const response = await request(app)
      .get(`/api/v1/organizations/${organizationId}/members`)
      .set("Cookie", loginResponse.headers["set-cookie"]);

    expect(response.status).toBe(200);
    expect(response.body.results).toBe(1);

    expect(
      response.body.data.members.some(
        (member) => member.email === "inactive-user@example.com"
      )
    ).toBe(false);
  });

    it("should allow salespersons with members:read permission", async () => {
    const ownerData = {
      name: "Permission Owner",
      email: "permission-owner@example.com",
      password: "TestPassword123",
    };

    const salespersonData = {
      name: "Permission Salesperson",
      email: "permission-salesperson@example.com",
      password: "TestPassword123",
    };

    await request(app)
      .post("/api/v1/auth/register")
      .send(ownerData);

    await request(app)
      .post("/api/v1/auth/register")
      .send(salespersonData);

    const ownerLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: ownerData.email,
        password: ownerData.password,
      });

    const organizationResponse = await request(app)
      .post("/api/v1/organizations")
      .set("Cookie", ownerLogin.headers["set-cookie"])
      .send({
        name: "Permission Test Organization",
      });

    const organizationId =
      organizationResponse.body.data.organization.id;

    const salesperson = await User.findOne({
      email: salespersonData.email,
    });

    await Membership.create({
      user: salesperson._id,
      organization: organizationId,
      role: "salesperson",
      status: "active",
    });

    const salespersonLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: salespersonData.email,
        password: salespersonData.password,
      });

    const response = await request(app)
      .get(`/api/v1/organizations/${organizationId}/members`)
      .set("Cookie", salespersonLogin.headers["set-cookie"]);

    expect(response.status).toBe(200);
  });
});
