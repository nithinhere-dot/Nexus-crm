import { beforeEach, describe, expect, it, vi } from "vitest";

import mongoose from "mongoose";
import Deal from "../../src/models/Deal.js";
import Customer from "../../src/models/Customer.js";
import { verifyOrganizationMember } from "../../src/services/customer.service.js";
import {
  createDeal,
  deleteDeal,
  getDeals,
  updateDeal,
} from "../../src/services/deal.service.js";

vi.mock("mongoose", () => ({
  default: { startSession: vi.fn() },
}));

vi.mock("../../src/models/Deal.js", () => ({
  default: {
    create: vi.fn(),
    find: vi.fn(),
    countDocuments: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
    populate: vi.fn(),
  },
}));

vi.mock("../../src/models/Customer.js", () => ({
  default: { findOne: vi.fn() },
}));

vi.mock("../../src/services/customer.service.js", () => ({
  verifyOrganizationMember: vi.fn(),
}));

vi.mock("../../src/services/notification.service.js", () => ({
  createNotification: vi.fn(),
}));

vi.mock("../../src/socket/socket.server.js", () => ({
  getIO: vi.fn(),
}));

describe("deal service", () => {
  beforeEach(() => vi.resetAllMocks());

  it("creates a deal for an active customer", async () => {
    Customer.findOne.mockResolvedValue({ _id: "customer-1" });
    const deal = { _id: "deal-1", title: "Acme renewal" };
    Deal.create.mockResolvedValue(deal);

    await expect(createDeal({
      organizationId: "org-1",
      userId: "user-1",
      data: { title: "Acme renewal", customer: "customer-1" },
    })).resolves.toBe(deal);
  });

  it("rejects a missing or inactive customer", async () => {
    Customer.findOne.mockResolvedValue(null);

    await expect(createDeal({
      organizationId: "org-1",
      userId: "user-1",
      data: { title: "Acme renewal", customer: "missing" },
    })).rejects.toMatchObject({
      statusCode: 404,
      message: "Customer not found or is not active",
    });
  });

  it("validates a new assignee", async () => {
    Customer.findOne.mockResolvedValue({ _id: "customer-1" });
    verifyOrganizationMember.mockResolvedValue(undefined);
    Deal.create.mockResolvedValue({ _id: "deal-1" });

    await createDeal({
      organizationId: "org-1",
      userId: "user-1",
      data: { title: "Deal", customer: "customer-1", assignedTo: "user-2" },
    });
    expect(verifyOrganizationMember).toHaveBeenCalledWith("org-1", "user-2");
  });

  it("gets paginated deals", async () => {
    const query = {
      sort: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
    };
    query.populate = vi.fn()
      .mockReturnValueOnce(query)
      .mockResolvedValueOnce([{ _id: "deal-1" }]);
    Deal.find.mockReturnValue(query);
    Deal.countDocuments.mockResolvedValue(1);

    const result = await getDeals({ organizationId: "org-1" });
    expect(result.deals).toHaveLength(1);
    expect(result.pagination.total).toBe(1);
  });

  it("rejects reopening a closed deal", async () => {
    const session = {
      withTransaction: vi.fn(async (callback) => callback()),
      endSession: vi.fn(),
    };
    mongoose.startSession.mockResolvedValue(session);
    Deal.findOne.mockReturnValue({
      session: vi.fn().mockResolvedValue({ _id: "deal-1", stage: "won" }),
    });

    await expect(updateDeal({
      organizationId: "org-1",
      userId: "user-1",
      dealId: "deal-1",
      data: { stage: "negotiation" },
    })).rejects.toMatchObject({
      statusCode: 409,
      message: "Closed deals cannot change their stage",
    });
  });

  it("throws 404 when deleting a missing deal", async () => {
    Deal.findOneAndUpdate.mockResolvedValue(null);

    await expect(deleteDeal({
      organizationId: "org-1",
      dealId: "missing",
    })).rejects.toMatchObject({ statusCode: 404, message: "Deal not found" });
  });
});
