
import { Router } from "express";

import authenticate from "../middleware/auth.middleware.js";
import authorizeOrganization from "../middleware/organization.middleware.js";
import requirePermission from "../middleware/permission.middleware.js";
import validate from "../middleware/validate.middleware.js";

import {
  createLeadSchema,
  updateLeadSchema,
} from "../validators/lead.validator.js";

import leadQuerySchema from "../validators/lead-query.validator.js";

import {
  createLeadController,
  getLeadsController,
  updateLeadController,
  deleteLeadController,
  convertLeadController,
} from "../controllers/lead.controller.js";

const router = Router();

// Create a new lead.
router.post(
  "/:organizationId",
  authenticate,
  authorizeOrganization,
  requirePermission("leads:create"),
  validate(createLeadSchema),
  createLeadController
);

// Retrieve leads with filtering, searching, sorting and pagination.
router.get(
  "/:organizationId",
  authenticate,
  authorizeOrganization,
  requirePermission("leads:read"),
  validate(leadQuerySchema, "query"),
  getLeadsController
);



router.patch(
  "/:organizationId/:leadId",
  authenticate,
  authorizeOrganization,
  requirePermission("leads:update"),
  validate(updateLeadSchema),
  updateLeadController
);


router.delete(
  "/:organizationId/:leadId",
  authenticate,
  authorizeOrganization,
  requirePermission("leads:delete"),
  deleteLeadController
);

router.post(
  "/:organizationId/:leadId/convert",
  authenticate,
  authorizeOrganization,
  requirePermission("leads:convert"),
  convertLeadController
);


export default router;
