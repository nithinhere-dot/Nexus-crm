import Customer from "../models/Customer.js";
import Membership from "../models/Membership.js";


export const createCustomer = async ({
  customerData,
  organizationId,
  userId,
}) => {
  const customer = await Customer.create({
    ...customerData,
    organization: organizationId,
    createdBy: userId,
  });

  return customer;
};


export const verifyOrganizationMember = async (organizationId, userId) => {
  const membership = await Membership.exists({
    organization: organizationId,
    user: userId,
    status: "active",
  });

  if (!membership) {
    const error = new Error(
      "Selected user is not an active member of this organization"
    );

    error.statusCode = 400;

    throw error;
  }
};


export const getCustomers = async ({
  organizationId,
  page = 1,
  limit = 10,
  search = "",
  sortBy = "createdAt",
  sortOrder = "desc",
  filters = {},
}) => {
  const skip = (page - 1) * limit;

  // Base filter: enforce organization isolation and exclude deleted customers.
  const filter = {
    organization: organizationId,
    isDeleted: { $ne: true },
  };

  // Search by name, email, or phone.
  if (search) {
    const searchRegex = new RegExp(
      search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i"
    );

    filter.$or = [
      { name: searchRegex },
      { email: searchRegex },
      { phone: searchRegex },
    ];
  }

  // Apply supported filters.
  const {
    status,
    source,
    assignedTo,
    createdBy,
    createdAfter,
    createdBefore,
  } = filters;

  const userIdsToVerify = [
    assignedTo === "unassigned" ? null : assignedTo,
    createdBy,
  ].filter(Boolean);

  const uniqueUserIds = [...new Set(userIdsToVerify.map(String))];

  await Promise.all(
    uniqueUserIds.map((userId) =>
      verifyOrganizationMember(organizationId, userId)
    )
  );

  if (status) {
    filter.status = status;
  }

  if (source) {
    filter.source = source;
  }

  if (assignedTo === "unassigned") {
    filter.assignedTo = null;
  } else if (assignedTo) {
    filter.assignedTo = assignedTo;
  }

  if (createdBy) {
    filter.createdBy = createdBy;
  }

  // Apply creation date range.
  if (createdAfter || createdBefore) {
    filter.createdAt = {};

    if (createdAfter) {
      filter.createdAt.$gte = createdAfter;
    }

    if (createdBefore) {
      filter.createdAt.$lte = createdBefore;
    }
  }

  // Allow only supported sorting fields.
  const allowedSortFields = ["createdAt", "name"];

  if (!allowedSortFields.includes(sortBy)) {
    sortBy = "createdAt";
  }

  const sortDirection = sortOrder === "asc" ? 1 : -1;

  const sortOptions = {
    [sortBy]: sortDirection,
  };

  const [customers, totalCustomers] = await Promise.all([
    Customer.find(filter)
      .sort(sortOptions)
      .skip(skip)
      .limit(limit),

    Customer.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(totalCustomers / limit);

  return {
    customers,
    pagination: {
      currentPage: page,
      limit,
      totalCustomers,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
};



export const updateCustomer = async ({
  customerId,
  organizationId,
  updateData,
}) => {
  const customer = await Customer.findOneAndUpdate(
    {
    _id: customerId,
    organization: organizationId,
    isDeleted: { $ne: true },
    },
    {
      $set: updateData,
    },
    {
      new: true,
      runValidators: true,
    }
  );

  if (!customer) {
    const error = new Error("Customer not found");
    error.statusCode = 404;
    throw error;
  }

  return customer;
};



export const deleteCustomer = async ({ customerId, organizationId }) => {
  const customer = await Customer.findOneAndUpdate(
    {
      _id: customerId,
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

  if (!customer) {
    const error = new Error("Customer not found");
    error.statusCode = 404;
    throw error;
  }

  return customer;
};
