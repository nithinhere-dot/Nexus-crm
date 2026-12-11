
import Lead from "../models/Lead.js";
import Membership from "../models/Membership.js";

const verifyOrganizationMember = async (organizationId, userId) => {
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

// Create a new lead.
export const createLead = async ({
  organizationId,
  userId,
  data,
}) => {
  const lead = await Lead.create({
    ...data,
    organization: organizationId,
    createdBy: userId,
  });

  return lead;
};

// Retrieve leads with filtering, searching, sorting and pagination.
export const getLeads = async ({
  organizationId,
  page = 1,
  limit = 10,
  search = "",
  sortBy = "createdAt",
  sortOrder = "desc",
  filters = {},
}) => {
  const skip = (page - 1) * limit;

  const filter = {
    organization: organizationId,
    isDeleted: { $ne: true },
  };

  const {
    status,
    source,
    assignedTo,
    createdBy,
    createdAfter,
    createdBefore,
  } = filters;

  // Verify that selected users belong to this organization.
  const userIdsToVerify = [
    assignedTo === "unassigned" ? null : assignedTo,
    createdBy,
  ].filter(Boolean);

  const uniqueUserIds = [
    ...new Set(userIdsToVerify.map(String)),
  ];

  await Promise.all(
    uniqueUserIds.map((userId) =>
      verifyOrganizationMember(organizationId, userId)
    )
  );

  // Search by name, email or phone.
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

  const [leads, totalLeads] = await Promise.all([
    Lead.find(filter)
      .sort(sortOptions)
      .skip(skip)
      .limit(limit),

    Lead.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(totalLeads / limit);

  return {
    leads,
    pagination: {
      currentPage: page,
      limit,
      totalLeads,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
};


export const updateLead = async ({
  organizationId,
  leadId,
  data,
}) => {
  // Find the lead within the current organization.
  const lead = await Lead.findOne({
    _id: leadId,
    organization: organizationId,
    isDeleted: { $ne: true },
  });

  if (!lead) {
    const error = new Error("Lead not found");
    error.statusCode = 404;
    throw error;
  }

  // Verify that the assigned user is an active organization member.
  if (
    Object.prototype.hasOwnProperty.call(data, "assignedTo") &&
    data.assignedTo !== null
  ) {
    await verifyOrganizationMember(
      organizationId,
      data.assignedTo
    );
  }

  // Update only the fields accepted by the validator.
  Object.assign(lead, data);

  await lead.save();

  return lead;
};



// Soft-delete a lead.
export const deleteLead = async ({
  organizationId,
  leadId,
}) => {
  const lead = await Lead.findOneAndUpdate(
    {
      _id: leadId,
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

  if (!lead) {
    const error = new Error("Lead not found");
    error.statusCode = 404;
    throw error;
  }

  return lead;
};
