
import Task from "../models/Task.js";
import Membership from "../models/Membership.js";
import Customer from "../models/Customer.js";
import Lead from "../models/Lead.js";
import Deal from "../models/Deal.js";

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

  const task = await Task.create({
    ...taskData,
    organization: organizationId,
    createdBy: userId,
    assignedBy: userId,
    assignedTo,
  });

  return task;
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
  const task = await Task.findOne({
    _id: taskId,
    organization: organizationId,
    isDeleted: false,
  });

  if (!task) {
    const error = new Error("Task not found");
    error.statusCode = 404;
    throw error;
  }

  // Validate a new assignee if the task is being reassigned.
  if (updateData.assignedTo) {
    await validateTaskAssignment({
      organizationId,
      assignerId: userId,
      assigneeId: updateData.assignedTo,
    });

    // Record who performed the latest assignment.
    updateData.assignedBy = userId;
  }

  // Validate the related Customer, Lead, or Deal.
  if (updateData.relatedTo) {
    await validateRelatedDocument({
      organizationId,
      relatedTo: updateData.relatedTo,
    });
  }

  // Maintain completion timestamp.
  if (updateData.status === "completed") {
    updateData.completedAt = new Date();
  } else if (updateData.status) {
    updateData.completedAt = null;
  }

  Object.assign(task, updateData);

  await task.save();

  return task;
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
