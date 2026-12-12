
import Deal from "../models/Deal.js";
import Customer from "../models/Customer.js";
import { verifyOrganizationMember } from "./customer.service.js";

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



export const getDeals = async ({
  organizationId,
  page = 1,
  limit = 10,
  search = "",
  sortBy = "createdAt",
  sortOrder = "desc",
  filters = {},
}) => {
  const query = {
    organization: organizationId,
    isDeleted: { $ne: true },
  };

  // Search by deal title.
  if (search) {
    query.title = {
      $regex: search,
      $options: "i",
    };
  }

  // Filter by deal stage.
  if (filters.stage) {
    query.stage = filters.stage;
  }

  // Filter by customer.
  if (filters.customer) {
    query.customer = filters.customer;
  }

  // Filter by assigned user.
  if (filters.assignedTo === "unassigned") {
    query.assignedTo = null;
  } else if (filters.assignedTo) {
    query.assignedTo = filters.assignedTo;
  }

  // Filter by deal value range.
  if (
    filters.minValue !== undefined ||
    filters.maxValue !== undefined
  ) {
    query.value = {};

    if (filters.minValue !== undefined) {
      query.value.$gte = filters.minValue;
    }

    if (filters.maxValue !== undefined) {
      query.value.$lte = filters.maxValue;
    }
  }

  const sort = {
    [sortBy]: sortOrder === "asc" ? 1 : -1,
  };

  const skip = (page - 1) * limit;

  const [deals, total] = await Promise.all([
    Deal.find(query)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate("customer", "name email")
      .populate("assignedTo", "name email"),

    Deal.countDocuments(query),
  ]);

  return {
    deals,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};



export const updateDeal = async ({
  organizationId,
  dealId,
  data,
}) => {
  // Find the deal within the current organization.
  const existingDeal = await Deal.findOne({
    _id: dealId,
    organization: organizationId,
    isDeleted: { $ne: true },
  });

  if (!existingDeal) {
    const error = new Error("Deal not found");
    error.statusCode = 404;
    throw error;
  }


  // Validate the assigned user if assignment is requested.
  if (data.assignedTo) {
    await verifyOrganizationMember(
      organizationId,
      data.assignedTo
    );
  }

  // Won and Lost deals cannot be reopened or switched.
  const closedStages = ["won", "lost"];

  if (
    closedStages.includes(existingDeal.stage) &&
    data.stage &&
    data.stage !== existingDeal.stage
  ) {
    const error = new Error(
      "Closed deals cannot change their stage"
    );
    error.statusCode = 409;
    throw error;
  }

  // Update the deal.
  const updatedDeal = await Deal.findOneAndUpdate(
    {
      _id: dealId,
      organization: organizationId,
      isDeleted: { $ne: true },
    },
    {
      $set: data,
    },
    {
      new: true,
      runValidators: true,
    }
  )
    .populate("customer", "name email")
    .populate("assignedTo", "name email");

  return updatedDeal;
};


export const deleteDeal = async ({
  organizationId,
  dealId,
}) => {
  const deletedDeal = await Deal.findOneAndUpdate(
    {
      _id: dealId,
      organization: organizationId,
      isDeleted: { $ne: true },
    },
    {
      $set: {
        isDeleted: true,
      },
    },
    {
      new: true,
    }
  );

  if (!deletedDeal) {
    const error = new Error("Deal not found");
    error.statusCode = 404;
    throw error;
  }

  return deletedDeal;
};