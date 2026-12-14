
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
    addMember,
    updateMemberRole,
    removeMember,
} from "../controllers/organization.controller.js";
import authorizeOrganization from "../middleware/organization.middleware.js";
import requirePermission from "../middleware/permission.middleware.js";
import { addMemberSchema,updateMemberRoleSchema } from "../validators/member.validator.js";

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

router.post(
  "/:organizationId/members",
  authenticate,
  authorizeOrganization,
  requirePermission("members:manage"),
  validate(addMemberSchema),
  addMember
);
router.patch(
  "/:organizationId/members/:memberId",
  authenticate,
  authorizeOrganization,
  requirePermission("members:manage"),
  validate(updateMemberRoleSchema),
  updateMemberRole
);

router.delete(
  "/:organizationId/members/:memberId",
  authenticate,
  authorizeOrganization,
  requirePermission("members:manage"),
  removeMember
);

export default router;
