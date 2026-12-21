
import { Router } from "express";

import {
  initiateFileUpload,
  completeFileUpload,
  getOrganizationFiles,
  downloadFile,
  deleteOrganizationFile
} from "../controllers/file.controller.js";

import authenticate from "../middleware/auth.middleware.js";
import authorizeOrganization from "../middleware/organization.middleware.js";
import validate from "../middleware/validate.middleware.js";

import {
  createFileSchema,
  completeUploadSchema,
  getFilesSchema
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

router.get(
  "/:organizationId",
  authorizeOrganization,
  validate(getFilesSchema, "query"),
  getOrganizationFiles
);

router.get(
  "/:organizationId/:fileId/download",
  authorizeOrganization,
  downloadFile
);

router.delete(
  "/:organizationId/:fileId",
  authorizeOrganization,
  deleteOrganizationFile
);

export default router;
