import { beforeEach, describe, expect, it, vi } from "vitest";

import Customer from "../../src/models/Customer.js";
import Membership from "../../src/models/Membership.js";
import {
  createCustomer,
  deleteCustomer,
  getCustomers,
  updateCustomer,
  verifyOrganizationMember,
} from "../../src/services/customer.service.js";

vi.mock("../../src/models/Customer.js", () => ({
  default: {
    create: vi.fn(),
    find: vi.fn(),
    countDocuments: vi.fn(),
    findOneAndUpdate: vi.fn(),
  },
}));

vi.mock("../../src/models/Membership.js", () => ({
  default: { exists: vi.fn() },
}));

describe("customer service", () => {
  beforeEach(() => vi.resetAllMocks());

  it("creates a customer in the organization", async () => {
    const customer = { _id: "customer-1" };
    Customer.create.mockResolvedValue(customer);

    await expect(createCustomer({
      customerData: { name: "Asha" },
      organizationId: "org-1",
      userId: "user-1",
    })).resolves.toBe(customer);
    expect(Customer.create).toHaveBeenCalledWith({
      name: "Asha",
      organization: "org-1",
      createdBy: "user-1",
    });
  });

  it("verifies active organization membership", async () => {
    Membership.exists.mockResolvedValue({ _id: "membership-1" });

    await expect(verifyOrganizationMember("org-1", "user-1")).resolves.toBeUndefined();
  });

  it("rejects a user who is not an active member", async () => {
    Membership.exists.mockResolvedValue(null);

    await expect(verifyOrganizationMember("org-1", "user-1"))
      .rejects.toMatchObject({
        statusCode: 400,
        message: "Selected user is not an active member of this organization",
      });
  });

  it("gets filtered and paginated customers", async () => {
    const query = {
      sort: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([{ _id: "customer-1" }]),
    };
    Customer.find.mockReturnValue(query);
    Customer.countDocuments.mockResolvedValue(1);

    const result = await getCustomers({ organizationId: "org-1" });

    expect(result.customers).toHaveLength(1);
    expect(result.pagination).toEqual({
      currentPage: 1,
      limit: 10,
      totalCustomers: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
  });

  it("updates a customer", async () => {
    const customer = { _id: "customer-1", name: "Updated" };
    Customer.findOneAndUpdate.mockResolvedValue(customer);

    await expect(updateCustomer({
      customerId: "customer-1",
      organizationId: "org-1",
      updateData: { name: "Updated" },
    })).resolves.toBe(customer);
  });

  it("throws 404 when deleting a missing customer", async () => {
    Customer.findOneAndUpdate.mockResolvedValue(null);

    await expect(deleteCustomer({
      customerId: "missing",
      organizationId: "org-1",
    })).rejects.toMatchObject({ statusCode: 404, message: "Customer not found" });
  });
});
