
import { Router } from "express";

import authenticate from "../middleware/auth.middleware.js";
import validate from "../middleware/validate.middleware.js";
import { createOrganizationSchema } from "../validators/organization.validator.js";
import { 
    create,
    getMyOrganizations,
    getOrganization,
} from "../controllers/organization.controller.js";

const router = Router();

router.post(
  "/",
  authenticate,
  validate(createOrganizationSchema),
  create
);

router.get("/", authenticate, getMyOrganizations);

router.get("/:organizationId", authenticate, getOrganization);

export default router;
