import { beforeEach, describe, expect, it, vi } from "vitest";

import mongoose from "mongoose";
import Organization from "../../src/models/Organization.js";
import Membership from "../../src/models/Membership.js";
import User from "../../src/models/user.js";
import { generateUniqueSlug } from "../../src/services/slug.service.js";
import {
  addMember,
  getOrganizationById,
  getOrganizationMembers,
  getUserOrganizations,
  removeMember,
  updateMemberRole,
} from "../../src/services/organization.service.js";

vi.mock("mongoose", () => ({
  default: { startSession: vi.fn() },
}));

vi.mock("../../src/models/Organization.js", () => ({
  default: { create: vi.fn() },
}));

vi.mock("../../src/models/Membership.js", () => ({
  default: {
    find: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn(),
  },
}));

vi.mock("../../src/models/user.js", () => ({
  default: { findOne: vi.fn() },
}));

vi.mock("../../src/services/slug.service.js", () => ({
  generateUniqueSlug: vi.fn(),
}));

describe("organization service", () => {
  beforeEach(() => vi.resetAllMocks());

  it("maps the current user's organizations", async () => {
    const memberships = [{
      role: "owner",
      createdAt: "2026-01-01",
      organization: {
        _id: "org-1",
        name: "Acme",
        slug: "acme",
      },
    }];
    const populate = vi.fn().mockResolvedValue(memberships);
    Membership.find.mockReturnValue({ populate });

    await expect(getUserOrganizations("user-1")).resolves.toEqual([{
      id: "org-1",
      name: "Acme",
      slug: "acme",
      role: "owner",
      joinedAt: "2026-01-01",
    }]);
  });

  it("returns 404 for an inaccessible organization", async () => {
    const populate = vi.fn().mockResolvedValue(null);
    Membership.findOne.mockReturnValue({ populate });

    await expect(getOrganizationById("org-1", "user-1"))
      .rejects.toMatchObject({ statusCode: 404, message: "Organization not found" });
  });

  it("filters inactive organization members", async () => {
    const query = {
      populate: vi.fn().mockReturnThis(),
      sort: vi.fn().mockResolvedValue([
        {
          role: "owner",
          user: { _id: "user-1", name: "Asha", email: "asha@example.com", isActive: true },
        },
        { role: "manager", user: { isActive: false } },
      ]),
    };
    Membership.find.mockReturnValue(query);

    await expect(getOrganizationMembers("org-1")).resolves.toEqual([{
      userId: "user-1",
      name: "Asha",
      email: "asha@example.com",
      role: "owner",
    }]);
  });

  it("adds an active user as a member", async () => {
    User.findOne.mockResolvedValue({ _id: "user-1", isActive: true });
    Membership.findOne.mockResolvedValue(null);
    const membership = { _id: "membership-1" };
    Membership.create.mockResolvedValue(membership);

    await expect(addMember({
      organizationId: "org-1",
      email: "Asha@example.com",
      role: "manager",
    })).resolves.toBe(membership);
    expect(User.findOne).toHaveBeenCalledWith({
      email: "asha@example.com",
      isActive: true,
    });
  });

  it("rejects an already-existing member", async () => {
    User.findOne.mockResolvedValue({ _id: "user-1" });
    Membership.findOne.mockResolvedValue({ _id: "membership-1" });

    await expect(addMember({
      organizationId: "org-1",
      email: "asha@example.com",
      role: "manager",
    })).rejects.toMatchObject({
      statusCode: 409,
      message: "User is already a member of this organization",
    });
  });

  it("prevents changing or removing oneself", async () => {
    const populate = vi.fn().mockResolvedValue({
      role: "manager",
      user: { _id: "user-1" },
    });
    Membership.findOne.mockReturnValue({ populate });

    await expect(updateMemberRole({
      organizationId: "org-1",
      memberId: "user-1",
      userId: "user-1",
      role: "salesperson",
    })).rejects.toMatchObject({ statusCode: 403, message: "You cannot change your own role" });

    await expect(removeMember({
      organizationId: "org-1",
      memberId: "user-1",
      userId: "user-1",
    })).rejects.toMatchObject({ statusCode: 403, message: "You cannot remove yourself" });
  });

  it("creates an organization and owner membership", async () => {
    const organization = {
      _id: "org-1",
      name: "Acme",
      slug: "acme",
      createdBy: "user-1",
      createdAt: "2026-01-01",
    };
    generateUniqueSlug.mockResolvedValue("acme");
    const session = {
      withTransaction: vi.fn(async (callback) => callback()),
      endSession: vi.fn(),
    };
    mongoose.startSession.mockResolvedValue(session);
    Organization.create.mockResolvedValue([organization]);
    Membership.create.mockResolvedValue([{}]);

    const { createOrganization } = await import("../../src/services/organization.service.js");
    await expect(createOrganization({ name: "Acme", userId: "user-1" }))
      .resolves.toMatchObject({ id: "org-1", name: "Acme", slug: "acme" });
  });
});
