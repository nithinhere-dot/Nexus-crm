
import Deal from "../models/Deal.js";
import Customer from "../models/Customer.js";
import { verifyOrganizationMember } from "./customer.service.js";
import mongoose from "mongoose";
import { createNotification } from "./notification.service.js";
import {getIO} from "../socket/socket.server.js"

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
  userId,
  dealId,
  data,
}) => {
  const hasAssignmentUpdate =
    Object.prototype.hasOwnProperty.call(data, "assignedTo");

  // Validate the new assignee before starting the transaction.
  if (hasAssignmentUpdate && data.assignedTo !== null) {
    await verifyOrganizationMember(
      organizationId,
      data.assignedTo
    );
  }

  const session = await mongoose.startSession();

  try {
    let updatedDeal;
    let notification=null;

    await session.withTransaction(async () => {
      notification=null;
      
      const existingDeal = await Deal.findOne({
        _id: dealId,
        organization: organizationId,
        isDeleted: { $ne: true },
      }).session(session);

      if (!existingDeal) {
        const error = new Error("Deal not found");
        error.statusCode = 404;
        throw error;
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

      // Detect genuine reassignment.
      const isReassignment =
        hasAssignmentUpdate &&
        data.assignedTo !== null &&
        existingDeal.assignedTo?.toString() !==
          data.assignedTo.toString();

      // Detect meaningful deal updates.
      const hasMeaningfulUpdate =
        (data.stage !== undefined &&
          data.stage !== existingDeal.stage) ||
        (data.value !== undefined &&
          data.value !== existingDeal.value);

      // Apply changes.
      Object.assign(existingDeal, data);

      updatedDeal = await existingDeal.save({ session });

      // Assignment notification takes priority.
      if (
        isReassignment &&
        updatedDeal.assignedTo.toString() !== userId.toString()
      ) {
        notification=await createNotification({
          recipient: updatedDeal.assignedTo,
          organization: organizationId,
          type: "deal_assigned",
          title: "Deal assigned to you",
          message: `You have been assigned the deal: ${updatedDeal.title}`,
          relatedTo: {
            model: "Deal",
            document: updatedDeal._id,
          },
          session,
        });
      } else if (
        hasMeaningfulUpdate &&
        updatedDeal.assignedTo &&
        updatedDeal.assignedTo.toString() !== userId.toString()
      ) {
        notification=await createNotification({
          recipient: updatedDeal.assignedTo,
          organization: organizationId,
          type: "deal_updated",
          title: "Deal updated",
          message: `The deal "${updatedDeal.title}" has been updated.`,
          relatedTo: {
            model: "Deal",
            document: updatedDeal._id,
          },
          session,
        });
      }
    });

    if(notification){
      getIO()
        .to(`user:${updatedDeal.assignedTo}`)
        .emit("notification:new", notification)
    }

    return Deal.populate(updatedDeal, [
      { path: "customer", select: "name email" },
      { path: "assignedTo", select: "name email" },
    ]);
  } finally {
    await session.endSession();
  }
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