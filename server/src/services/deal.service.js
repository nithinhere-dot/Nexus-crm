
import Deal from "../models/Deal.js";
import Customer from "../models/Customer.js";
import { verifyOrganizationMember } from "./membership.service.js";

export const createDeal = async ({
  organizationId,
  userId,
  data,
}) => {
  // Verify that the customer belongs to this organization.
  const customer = await Customer.findOne({
    _id: data.customer,
    organization: organizationId,
    isDeleted: { $ne: true },
    status: "active",
  });

  if (!customer) {
    const error = new Error(
      "Customer not found or is not active"
    );
    error.statusCode = 404;
    throw error;
  }

  // Verify the assigned user is an active organization member.
  if (data.assignedTo) {
    await verifyOrganizationMember(
      organizationId,
      data.assignedTo
    );
  }

  const deal = await Deal.create({
    ...data,
    organization: organizationId,
    createdBy: userId,
  });

  return deal;
};
