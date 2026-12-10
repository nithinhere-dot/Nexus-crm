
import { Router } from "express";

import authenticate from "../middleware/auth.middleware.js";
import validate from "../middleware/validate.middleware.js";
import { createOrganizationSchema } from "../validators/organization.validator.js";
import { 
    create,
    getMyOrganizations,
    getOrganization,
    getDetails,
    getAllMembers,
} from "../controllers/organization.controller.js";
import authorizeOrganization from "../middleware/organization.middleware.js";
import requirePermission from "../middleware/permission.middleware.js";

const router = Router();

router.post(
  "/",
  authenticate,
  validate(createOrganizationSchema),
  create
);

router.get("/", authenticate, getMyOrganizations);

router.get(
  "/:organizationId",
  authenticate,
  authorizeOrganization,
  getDetails
);

router.get(
  "/:organizationId/members",
  authenticate,
  authorizeOrganization,
  requirePermission("members:read"),
  getAllMembers
);

export default router;
