
import express from "express";

import {
  createDealController,
  getDealsController,
  updateDealController,
  deleteDealController,
} from "../controllers/deal.controller.js";

import authenticate from "../middleware/auth.middleware.js";
import authorizeOrganization from "../middleware/organization.middleware.js";
import requirePermission from "../middleware/permission.middleware.js";

import validate from "../middleware/validate.middleware.js";

import {
  createDealSchema,
  updateDealSchema,
} from "../validators/deal.validator.js";

import {
  dealQuerySchema,
} from "../validators/deal-query.validator.js";

const router = express.Router();

// All Deal routes require authentication and organization authorization.
router.use(authenticate);
router.use(authorizeOrganization);

// Get all Deals.
router.get(
  "/:organizationId",
  requirePermission("deals:read"),
  validate(dealQuerySchema, "query"),
  getDealsController
);

// Create a Deal.
router.post(
  "/:organizationId",
  requirePermission("deals:create"),
  validate(createDealSchema),
  createDealController
);

// Update a Deal.
router.patch(
  "/:organizationId/:dealId",
  requirePermission("deals:update"),
  validate(updateDealSchema),
  updateDealController
);

// Delete a Deal.
router.delete(
  "/:organizationId/:dealId",
  requirePermission("deals:delete"),
  deleteDealController
);

export default router;
