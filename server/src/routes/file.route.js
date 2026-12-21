
import { Router } from "express";

import {
  initiateFileUpload,
  completeFileUpload,
} from "../controllers/file.controller.js";

import { authenticate } from "../middlewares/auth.middleware.js";
import { authorizeOrganization } from "../middlewares/organization.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";

import {
  createFileSchema,
  completeUploadSchema,
} from "../validators/file.validator.js";

const router = Router();

router.use(authenticate);

router.post(
  "/:organizationId/initiate",
  authorizeOrganization,
  validate(createFileSchema),
  initiateFileUpload
);

router.post(
  "/:organizationId/complete",
  authorizeOrganization,
  validate(completeUploadSchema),
  completeFileUpload
);

export default router;
