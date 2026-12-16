
import { Router } from "express";

import authenticate from "../middleware/auth.middleware.js";
import authorizeOrganization from "../middleware/organization.middleware.js";
import requirePermission from "../middleware/permission.middleware.js";
import validate from "../middleware/validate.middleware.js";

import { notificationQuerySchema } from "../validators/notification.validator.js";

import {
  getNotificationsController,
} from "../controllers/notification.controller.js";

const router = Router();

// Get notifications for the authenticated user.
router.get(
  "/:organizationId",
  authenticate,
  authorizeOrganization,
  requirePermission("notifications:read"),
  validate(notificationQuerySchema, "query"),
  getNotificationsController
);

export default router;
