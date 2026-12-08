
import { Router } from "express";

import authenticate from "../middleware/auth.middleware.js";
import validate from "../middleware/validate.middleware.js";
import { createOrganizationSchema } from "../validators/organization.validator.js";
import { 
    create,
    getMyOrganizations,
    getOrganization,
    getDetails,
} from "../controllers/organization.controller.js";
import authorizeOrganization from "../middleware/organization.middleware.js";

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

export default router;
