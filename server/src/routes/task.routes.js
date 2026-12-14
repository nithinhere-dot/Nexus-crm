
import { Router } from "express";

import authenticate from "../middleware/auth.middleware.js";
import authorizeOrganization from "../middleware/organization.middleware.js";
import requirePermission from "../middleware/permission.middleware.js";
import validate from "../middleware/validate.middleware.js";
import validateObjectId from "../middleware/object-id.middleware.js";
import {
  createTaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} from "../validators/task.validator.js";

import { taskQuerySchema } from "../validators/task-query.validator.js";

import {
  create,
  getAll,
  update,
  updateStatus,
  remove,
} from "../controllers/task.controller.js";

const router = Router();

// Create a task.
router.post(
  "/:organizationId",
  authenticate,
  authorizeOrganization,
  requirePermission("tasks:create"),
  validate(createTaskSchema),
  create
);

// Get organization tasks.
router.get(
  "/:organizationId",
  authenticate,
  authorizeOrganization,
  requirePermission("tasks:read"),
  validate(taskQuerySchema, "query"),
  getAll
);

// Update only the task status.
router.patch(
  "/:organizationId/:taskId/status",
  authenticate,
  authorizeOrganization,
  requirePermission("tasks:update:own-status"),
  validateObjectId("taskId"),
  validate(updateTaskStatusSchema),
  updateStatus
);

// Update task details.
router.patch(
  "/:organizationId/:taskId",
  authenticate,
  authorizeOrganization,
  requirePermission("tasks:update"),
  validateObjectId("taskId"),
  validate(updateTaskSchema),
  update
);

// Soft-delete a task.
router.delete(
  "/:organizationId/:taskId",
  authenticate,
  authorizeOrganization,
  validateObjectId("taskId"),
  requirePermission("tasks:delete"),
  remove
);

export default router;
