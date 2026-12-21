import { beforeEach, describe, expect, it, vi } from "vitest";

import mongoose from "mongoose";
import Lead from "../../src/models/Lead.js";
import Membership from "../../src/models/Membership.js";
import Customer from "../../src/models/Customer.js";
import {
  convertLead,
  createLead,
  deleteLead,
  getLeads,
  updateLead,
} from "../../src/services/lead.service.js";

vi.mock("mongoose", () => ({
  default: { startSession: vi.fn() },
}));

vi.mock("../../src/models/Lead.js", () => ({
  default: {
    create: vi.fn(),
    find: vi.fn(),
    countDocuments: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
  },
}));

vi.mock("../../src/models/Membership.js", () => ({
  default: { exists: vi.fn() },
}));

vi.mock("../../src/models/Customer.js", () => ({
  default: { create: vi.fn() },
}));

vi.mock("../../src/services/notification.service.js", () => ({
  createNotification: vi.fn(),
}));

vi.mock("../../src/socket/socket.server.js", () => ({
  getIO: vi.fn(() => ({ to: vi.fn(() => ({ emit: vi.fn() })) })),
}));

describe("lead service", () => {
  beforeEach(() => vi.resetAllMocks());

  it("creates a lead", async () => {
    const lead = { _id: "lead-1", name: "Asha" };
    Lead.create.mockResolvedValue(lead);

    await expect(createLead({
      organizationId: "org-1",
      userId: "user-1",
      data: { name: "Asha" },
    })).resolves.toBe(lead);
  });

  it("gets leads with pagination", async () => {
    const query = {
      sort: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([{ _id: "lead-1" }]),
    };
    Lead.find.mockReturnValue(query);
    Lead.countDocuments.mockResolvedValue(1);

    const result = await getLeads({ organizationId: "org-1" });

    expect(result.leads).toHaveLength(1);
    expect(result.pagination.totalLeads).toBe(1);
  });

  it("rejects a lead filter for an inactive assignee", async () => {
    Membership.exists.mockResolvedValue(null);

    await expect(getLeads({
      organizationId: "org-1",
      filters: { assignedTo: "user-2" },
    })).rejects.toMatchObject({ statusCode: 400 });
  });

  it("throws 404 when updating a missing lead", async () => {
    const session = {
      withTransaction: vi.fn(async (callback) => callback()),
      endSession: vi.fn(),
    };
    mongoose.startSession.mockResolvedValue(session);
    Lead.findOne.mockReturnValue({
      session: vi.fn().mockResolvedValue(null),
    });

    await expect(updateLead({
      organizationId: "org-1",
      userId: "user-1",
      leadId: "missing",
      data: { name: "Updated" },
    })).rejects.toMatchObject({ statusCode: 404, message: "Lead not found" });
  });

  it("soft-deletes a lead", async () => {
    const lead = { _id: "lead-1", isDeleted: true };
    Lead.findOneAndUpdate.mockResolvedValue(lead);

    await expect(deleteLead({
      organizationId: "org-1",
      leadId: "lead-1",
    })).resolves.toBe(lead);
  });

  it("rejects conversion unless the lead is qualified", async () => {
    const lead = { _id: "lead-1", status: "new" };
    const session = {
      withTransaction: vi.fn(async (callback) => callback()),
      endSession: vi.fn(),
    };
    mongoose.startSession.mockResolvedValue(session);
    Lead.findOne.mockReturnValue({
      session: vi.fn().mockResolvedValue(lead),
    });

    await expect(convertLead({
      organizationId: "org-1",
      leadId: "lead-1",
      userId: "user-1",
    })).rejects.toMatchObject({
      statusCode: 400,
      message: "Only qualified leads can be converted",
    });
  });
});
