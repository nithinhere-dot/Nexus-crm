
import { Router } from "express";

import authenticate from "../middleware/auth.middleware.js";
import authorizeOrganization from "../middleware/organization.middleware.js";
import requirePermission from "../middleware/permission.middleware.js";
import validate from "../middleware/validate.middleware.js";
import validateObjectId from "../middleware/object-id.middleware.js";
import { notificationQuerySchema } from "../validators/notification.validator.js";

import {
  getNotificationsController,
  getUnreadNotificationCountController,
  markNotificationAsReadController,
  markAllNotificationsAsReadController,
  deleteNotificationController,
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

router.get(
  "/:organizationId/unread-count",
  authenticate,
  authorizeOrganization,
  requirePermission("notifications:read"),
  getUnreadNotificationCountController
);

router.patch(
  "/:organizationId/:notificationId/read",
  authenticate,
  authorizeOrganization,
  requirePermission("notifications:read"),
  validateObjectId("notificationId"),
  markNotificationAsReadController
);


router.patch(
  "/:organizationId/read-all",
  authenticate,
  authorizeOrganization,
  requirePermission("notifications:read"),
  markAllNotificationsAsReadController
);


router.delete(
  "/:organizationId/:notificationId",
  authenticate,
  authorizeOrganization,
  requirePermission("notifications:read"),
  validateObjectId("notificationId"),
  deleteNotificationController
);


export default router;
