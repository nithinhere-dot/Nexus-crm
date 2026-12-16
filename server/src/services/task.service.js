
import Task from "../models/Task.js";
import Membership from "../models/Membership.js";
import { createNotification } from "./notification.service.js";
import Customer from "../models/Customer.js";
import Lead from "../models/Lead.js";
import Deal from "../models/Deal.js";

import mongoose from "mongoose";

const ASSIGNMENT_HIERARCHY = {
  owner: ["admin", "manager", "salesperson"],
  admin: ["manager", "salesperson"],
  manager: ["salesperson"],
  salesperson: [],
};

const getActiveMembership = async (organizationId, userId) => {
  return Membership.findOne({
    organization: organizationId,
    user: userId,
    status: "active",
  });
};

const validateTaskAssignment = async ({
  organizationId,
  assignerId,
  assigneeId,
}) => {
  const [assignerMembership, assigneeMembership] = await Promise.all([
    getActiveMembership(organizationId, assignerId),
    getActiveMembership(organizationId, assigneeId),
  ]);

  if (!assignerMembership) {
    const error = new Error("You are not an active organization member");
    error.statusCode = 403;
    throw error;
  }

  if (!assigneeMembership) {
    const error = new Error(
      "Selected assignee is not an active organization member"
    );
    error.statusCode = 400;
    throw error;
  }

  if (assignerId.toString() === assigneeId.toString()) {
    return;
  }

  const allowedRoles = ASSIGNMENT_HIERARCHY[assignerMembership.role];

  if (!allowedRoles.includes(assigneeMembership.role)) {
    const error = new Error(
      "You are not allowed to assign tasks to this user"
    );
    error.statusCode = 403;
    throw error;
  }
};

const validateRelatedDocument = async ({
  organizationId,
  relatedTo,
}) => {
  if (!relatedTo) return;

  const models = {
    Customer,
    Lead,
    Deal,
  };

  const Model = models[relatedTo.model];

  const document = await Model.exists({
    _id: relatedTo.document,
    organization: organizationId,
    isDeleted: { $ne: true },
  });

  if (!document) {
    const error = new Error(
      `${relatedTo.model} not found in this organization`
    );
    error.statusCode = 404;
    throw error;
  }
};


export const createTask = async ({
  taskData,
  organizationId,
  userId,
}) => {
  const assignedTo = taskData.assignedTo || userId;

  await Promise.all([
    validateTaskAssignment({
      organizationId,
      assignerId: userId,
      assigneeId: assignedTo,
    }),
    validateRelatedDocument({
      organizationId,
      relatedTo: taskData.relatedTo,
    }),
  ]);

  const session = await mongoose.startSession();

  try {
    let task;

    await session.withTransaction(async () => {
      [task] = await Task.create(
        [
          {
            ...taskData,
            organization: organizationId,
            createdBy: userId,
            assignedBy: userId,
            assignedTo,
          },
        ],
        { session }
      );

      if (assignedTo.toString() !== userId.toString()) {
        await createNotification({
          recipient: assignedTo,
          organization: organizationId,
          type: "task_assigned",
          title: "New task assigned",
          message: `You have been assigned the task: ${task.title}`,
          relatedTo: {
            model: "Task",
            document: task._id,
          },
          session,
        });
      }
    });

    return task;
  } finally {
    await session.endSession();
  }
};


export const getTasks = async ({
  organizationId,
  userId,
  userRole,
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
    isDeleted: false,
  };

  const {
    status,
    priority,
    assignedTo,
    createdBy,
    assignedBy,
    dueAfter,
    dueBefore,
    view,
  } = filters;

  // Search by task title or description.
  if (search) {
    const searchRegex = new RegExp(
      search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i"
    );

    filter.$or = [
      { title: searchRegex },
      { description: searchRegex },
    ];
  }

  // Apply filters.
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (assignedTo) filter.assignedTo = assignedTo;
  if (createdBy) filter.createdBy = createdBy;
  if (assignedBy) filter.assignedBy = assignedBy;

  // Apply task views.
  if (view === "myTasks") {
    filter.assignedTo = userId;
  }

  if (view === "createdByMe") {
    filter.createdBy = userId;
  }

  if (view === "assignedByMe") {
    filter.assignedBy = userId;
    filter.assignedTo = { $ne: userId };
  }

  // Apply due-date range.
  if (dueAfter || dueBefore) {
    filter.dueDate = {};

    if (dueAfter) filter.dueDate.$gte = dueAfter;
    if (dueBefore) filter.dueDate.$lte = dueBefore;
  }

  // Enforce salesperson visibility after all other filters.
  if (userRole === "salesperson") {
    filter.assignedTo = userId;
  }

  // Allow only supported sorting fields.
  const allowedSortFields = [
    "createdAt",
    "updatedAt",
    "dueDate",
    "title",
  ];

  if (!allowedSortFields.includes(sortBy)) {
    sortBy = "createdAt";
  }

  const sortDirection = sortOrder === "asc" ? 1 : -1;
  const sortOptions = { [sortBy]: sortDirection };

  const [tasks, totalTasks] = await Promise.all([
    Task.find(filter)
      .populate("assignedTo", "name email")
      .populate("assignedBy", "name email")
      .populate("createdBy", "name email")
      .sort(sortOptions)
      .skip(skip)
      .limit(limit),

    Task.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(totalTasks / limit);

  return {
    tasks,
    pagination: {
      currentPage: page,
      limit,
      totalTasks,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
};


export const updateTask = async ({
  taskId,
  organizationId,
  userId,
  updateData,
}) => {
  const session = await mongoose.startSession();

  try {
    let task;

    await session.withTransaction(async () => {
      task = await Task.findOne({
        _id: taskId,
        organization: organizationId,
        isDeleted: false,
      }).session(session);

      if (!task) {
        const error = new Error("Task not found");
        error.statusCode = 404;
        throw error;
      }

      const updates = { ...updateData };
      let isReassignment = false;

      // Validate and record genuine reassignment.
      if (updates.assignedTo) {
        isReassignment =
          task.assignedTo.toString() !== updates.assignedTo.toString();

        if (isReassignment) {
          await validateTaskAssignment({
            organizationId,
            assignerId: userId,
            assigneeId: updates.assignedTo,
          });

          updates.assignedBy = userId;
        } else {
          delete updates.assignedTo;
        }
      }

      // Validate the related document.
      if (updates.relatedTo) {
        await validateRelatedDocument({
          organizationId,
          relatedTo: updates.relatedTo,
        });
      }

      // Maintain completion timestamp.
      if (updates.status) {
        if (updates.status === "completed") {
          if (task.status !== "completed") {
            updates.completedAt = new Date();
          }
        } else {
          updates.completedAt = null;
        }
      }

      Object.assign(task, updates);

      await task.save({ session });

      // Notify the new assignee after a genuine reassignment.
      if (
        isReassignment &&
        task.assignedTo.toString() !== userId.toString()
      ) {
        await createNotification({
          recipient: task.assignedTo,
          organization: organizationId,
          type: "task_reassigned",
          title: "Task reassigned to you",
          message: `The task has been reassigned to you: ${task.title}`,
          relatedTo: {
            model: "Task",
            document: task._id,
          },
          session,
        });
      }
    });

    return task;
  } finally {
    await session.endSession();
  }
};


export const updateTaskStatus = async ({
  taskId,
  organizationId,
  userId,
  status,
}) => {
  const task = await Task.findOneAndUpdate(
    {
      _id: taskId,
      organization: organizationId,
      assignedTo: userId,
      isDeleted: false,
    },
    {
      $set: {
        status,
        completedAt: status === "completed" ? new Date() : null,
      },
    },
    {
      new: true,
      runValidators: true,
    }
  );

  if (!task) {
    const error = new Error(
      "Task not found or you are not assigned to this task"
    );
    error.statusCode = 404;
    throw error;
  }

  return task;
};

export const deleteTask = async ({
  taskId,
  organizationId,
}) => {
  const task = await Task.findOneAndUpdate(
    {
      _id: taskId,
      organization: organizationId,
      isDeleted: false,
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

  if (!task) {
    const error = new Error("Task not found");
    error.statusCode = 404;
    throw error;
  }

  return task;
};
