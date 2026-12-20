
import Lead from "../models/Lead.js";
import Membership from "../models/Membership.js";
import { createNotification } from "./notification.service.js";
import mongoose from "mongoose";
import Customer from "../models/Customer.js";
import {getIO} from "../socket/socket.server.js"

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
  userId,
  leadId,
  data,
}) => {
  const hasAssignmentUpdate =
    Object.prototype.hasOwnProperty.call(data, "assignedTo");

  let isReassignment = false;
  let notification = null;

  // Validate the new assignee.
  if (hasAssignmentUpdate && data.assignedTo !== null) {
    await verifyOrganizationMember(
      organizationId,
      data.assignedTo
    );
  }

  const session = await mongoose.startSession();

  try {
    let lead;

    await session.withTransaction(async () => {
      isReassignment=false;
      notification = null;
      lead = await Lead.findOne({
        _id: leadId,
        organization: organizationId,
        isDeleted: { $ne: true },
      }).session(session);

      if (!lead) {
        const error = new Error("Lead not found");
        error.statusCode = 404;
        throw error;
      }

      // Detect an actual change to the assignee.
      if (hasAssignmentUpdate && data.assignedTo !== null) {
        isReassignment =
          !lead.assignedTo ||
          lead.assignedTo.toString() !== data.assignedTo.toString();
      }

      // Update only the validated fields.
      Object.assign(lead, data);

      await lead.save({ session });

      // Notify the new assignee, unless the updater assigned it to themselves.
      if (
        isReassignment &&
        lead.assignedTo.toString() !== userId.toString()
      ) {
        notification=await createNotification({
          recipient: lead.assignedTo,
          organization: organizationId,
          type: "lead_assigned",
          title: "New lead assigned",
          message: `A lead has been assigned to you: ${lead.name}`,
          relatedTo: {
            model: "Lead",
            document: lead._id,
          },
          session,
        });
      }
    });

    if(notification){
      getIO()
        .to(`user:${notification.recipient}`)
        .emit("notification:new", notification)
    }

    return lead;
  } finally {
    await session.endSession();
  }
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

export const convertLead = async ({
  organizationId,
  leadId,
  userId,
}) => {
  const session = await mongoose.startSession();

  try {
    let convertedLead;
    let customer;

    await session.withTransaction(async () => {
      // Find the lead within the current organization.
      const lead = await Lead.findOne({
        _id: leadId,
        organization: organizationId,
        isDeleted: { $ne: true },
      }).session(session);

      if (!lead) {
        const error = new Error("Lead not found");
        error.statusCode = 404;
        throw error;
      }

      // Prevent converting an already converted lead.
      if (lead.convertedToCustomer) {
        const error = new Error("Lead has already been converted");
        error.statusCode = 409;
        throw error;
      }

      // Only qualified leads can be converted.
      if (lead.status !== "qualified") {
        const error = new Error("Only qualified leads can be converted");
        error.statusCode = 400;
        throw error;
      }

      // Verify the assigned user is an active organization member.
      if (lead.assignedTo) {
        await verifyOrganizationMember(
          organizationId,
          lead.assignedTo
        );
      }

      // Create the customer inside the transaction.
      [customer] = await Customer.create(
        [
          {
            organization: organizationId,
            name: lead.name,
            email: lead.email,
            phone: lead.phone,
            jobTitle: lead.jobTitle,
            source: lead.source,
            assignedTo: lead.assignedTo,
            createdBy: userId,
          },
        ],
        { session }
      );
      // Atomically update the lead only if it is still eligible.
      convertedLead = await Lead.findOneAndUpdate(
        {
          _id: leadId,
          organization: organizationId,
          status: "qualified",
          convertedToCustomer: null,
          isDeleted: { $ne: true },
        },
        {
          $set: {
            status: "converted",
            convertedToCustomer: customer._id,
          },
        },
        {
          new: true,
          runValidators: true,
          session,
        }
      );

      // If another request changed the lead, abort the transaction.
      if (!convertedLead) {
        const error = new Error(
          "Lead conversion conflict. Please refresh and try again."
        );
        error.statusCode = 409;
        throw error;
      }
    });

    return {
      lead: convertedLead,
      customer,
    };
  } finally {
    await session.endSession();
  }
};
