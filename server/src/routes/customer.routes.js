
import { Router } from "express";

import authenticate from "../middleware/auth.middleware.js";
import authorizeOrganization from "../middleware/organization.middleware.js";
import requirePermission from "../middleware/permission.middleware.js";
import validate from "../middleware/validate.middleware.js";

import { createCustomerSchema } from "../validators/customer.validator.js";
import { create } from "../controllers/customer.controller.js";
import { getAll } from "../controllers/customer.controller.js";


const router = Router();

router.post(
  "/:organizationId",
  authenticate,
  authorizeOrganization,
  requirePermission("customers:create"),
  validate(createCustomerSchema),
  create
);

router.get(
  "/:organizationId",
  authenticate,
  authorizeOrganization,
  requirePermission("customers:read"),
  getAll
);

export default router;
