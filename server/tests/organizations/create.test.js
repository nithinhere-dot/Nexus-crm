import { describe, it, expect ,vi} from "vitest";
import request from "supertest";
import app from "../../src/app.js";
import User from "../../src/models/user.js";
import Organization from "../../src/models/Organization.js";
import Membership from "../../src/models/Membership.js";


describe("Organization API - Creation", () => {
  it("should create an organization and assign the creator as owner", async () => {
    const userData = {
      name: "Organization Test User",
      email: "org-test@example.com",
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

    const response = await request(app)
      .post("/api/v1/organizations")
      .set("Cookie", cookies)
      .send({
        name: "Acme Technologies",
      });

    expect(response.status).toBe(201);
    expect(response.body.status).toBe("success");
    expect(response.body.message).toBe(
      "Organization created successfully"
    );

    const organization = await Organization.findOne({
      name: "Acme Technologies",
    });

    expect(organization).toBeDefined();

    const user = await User.findOne({
      email: userData.email,
    });

    const membership = await Membership.findOne({
      user: user._id,
      organization: organization._id,
    });

    expect(membership).toBeDefined();
    expect(membership.role).toBe("owner");
    expect(membership.status).toBe("active");

    expect(response.body.data.organization).toMatchObject({
      name: "Acme Technologies",
      slug: "acme-technologies",
    });
  });

  it("should generate a unique slug for duplicate organization names", async () => {
    const userData = {
      name: "Duplicate Slug User",
      email: "duplicate-slug@example.com",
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

    const firstResponse = await request(app)
      .post("/api/v1/organizations")
      .set("Cookie", cookies)
      .send({
        name: "Acme Technologies",
      });

    const secondResponse = await request(app)
      .post("/api/v1/organizations")
      .set("Cookie", cookies)
      .send({
        name: "Acme Technologies",
      });

    expect(firstResponse.status).toBe(201);
    expect(secondResponse.status).toBe(201);

    expect(firstResponse.body.data.organization.slug).toBe(
      "acme-technologies"
    );

    expect(secondResponse.body.data.organization.slug).toBe(
      "acme-technologies-2"
    );

    const organizations = await Organization.find({
      createdBy: (await User.findOne({
        email: userData.email,
      }))._id,
    });

    expect(organizations).toHaveLength(2);
  });
});


it("should roll back organization creation if membership creation fails", async () => {
  const userData = {
    name: "Rollback Test User",
    email: "rollback@example.com",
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

  const membershipCreateSpy = vi
    .spyOn(Membership, "create")
    .mockRejectedValueOnce(new Error("Simulated membership failure"));

  try {
    const response = await request(app)
      .post("/api/v1/organizations")
      .set("Cookie", cookies)
      .send({
        name: "Rollback Technologies",
      });

    expect(response.status).toBe(500);

    const organization = await Organization.findOne({
      name: "Rollback Technologies",
    });

    expect(organization).toBeNull();

    const membership = await Membership.findOne({
      user: (await User.findOne({
        email: userData.email,
      }))._id,
    });

    expect(membership).toBeNull();
  } finally {
    membershipCreateSpy.mockRestore();
  }
});
