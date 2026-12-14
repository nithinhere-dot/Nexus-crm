
import {
  createTask,
  getTasks,
  updateTask,
  updateTaskStatus,
  deleteTask,
} from "../services/task.service.js";

export const create = async (req, res) => {
  const task = await createTask({
    taskData: req.body,
    organizationId: req.organization._id,
    userId: req.user.id,
  });

  res.status(201).json({
    status: "success",
    message: "Task created successfully",
    data: {
      task,
    },
  });
};

export const getAll = async (req, res) => {
  const {
    page,
    limit,
    search,
    sortBy,
    sortOrder,
    status,
    priority,
    assignedTo,
    createdBy,
    assignedBy,
    dueAfter,
    dueBefore,
    view,
  } = req.query;

  const result = await getTasks({
    organizationId: req.organization._id,
    userId: req.user.id,
    userRole: req.membership.role,
    page:Number(page) || 1,
    limit:Number(limit) || 10,
    search,
    sortBy,
    sortOrder,
    filters: {
      status,
      priority,
      assignedTo,
      createdBy,
      assignedBy,
      dueAfter,
      dueBefore,
      view,
    },
  });

  res.status(200).json({
    status: "success",
    data: result,
  });
};

export const update = async (req, res) => {
  const task = await updateTask({
    taskId: req.params.taskId,
    organizationId: req.organization._id,
    userId: req.user.id,
    updateData: req.body,
  });

  res.status(200).json({
    status: "success",
    message: "Task updated successfully",
    data: {
      task,
    },
  });
};

export const updateStatus = async (req, res) => {
  const task = await updateTaskStatus({
    taskId: req.params.taskId,
    organizationId: req.organization._id,
    userId: req.user.id,
    status: req.body.status,
  });

  res.status(200).json({
    status: "success",
    message: "Task status updated successfully",
    data: {
      task,
    },
  });
};

export const remove = async (req, res) => {
  const task = await deleteTask({
    taskId: req.params.taskId,
    organizationId: req.organization._id,
  });

  res.status(200).json({
    status: "success",
    message: "Task deleted successfully",
    data: {
      task,
    },
  });
};
