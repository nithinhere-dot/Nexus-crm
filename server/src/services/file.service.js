import { randomUUID } from "node:crypto";

import Customer from "../models/Customer.js";
import Lead from "../models/Lead.js";
import Deal from "../models/Deal.js";
import File from "../models/File.js";
import {
  generateUploadUrl,
  getObjectMetadata,
  generateDownloadUrl,
  deleteObject,
  listObjects,
  getObjectBuffer,
} from "./storage.service.js";

import { validateFileSignature } from "../utils/file-signature.js";


export const initiateUpload = async ({
  fileData,
  organizationId,
  userId,
}) => {
  // Validate the related document, if provided.
  if (fileData.relatedTo) {
    const models = {
      Customer,
      Lead,
      Deal,
    };

    const RelatedModel = models[fileData.relatedTo.model];

    const relatedDocument = await RelatedModel.findOne({
      _id: fileData.relatedTo.document,
      organization: organizationId,
      isDeleted: { $ne: true },
    });

    if (!relatedDocument) {
      const error = new Error("Related document not found");
      error.statusCode = 404;
      throw error;
    }
  }

  // Generate a unique storage key.
  const storageKey =
    `organizations/${organizationId}/users/${userId}/files/${randomUUID()}`;

  // Create a pending file document.
  const file = await File.create({
    organization: organizationId,
    originalName: fileData.originalName,
    storageKey,
    mimeType: fileData.mimeType,
    size: fileData.size,
    uploadedBy: userId,
    relatedTo: fileData.relatedTo,
    status: "pending",
    uploadExpiresAt: new Date(Date.now() + 5 * 60 * 1000),
  });

  try {
    // Generate the temporary upload URL.
    const uploadUrl = await generateUploadUrl({
      storageKey,
      mimeType: fileData.mimeType,
      size: fileData.size,
    });

    return {
      fileId: file._id,
      uploadUrl,
      expiresIn: 300,
    };
  } catch (error) {
    // Mark the pending document as deleted if URL generation fails.
    await File.updateOne(
      { _id: file._id },
      { $set: { isDeleted: true } }
    );

    throw error;
  }
};

export const completeUpload = async ({ fileId, organizationId, userId }) => {
  const file = await File.findOne({
    _id: fileId,
    organization: organizationId,
    uploadedBy: userId,
    status: "pending",
    isDeleted: false,
    uploadExpiresAt: { $gt: new Date() },
  });

  if (!file) {
    const error = new Error("Upload session not found or expired");
    error.statusCode = 404;
    throw error;
  }

  // Verify actual object metadata.
  const metadata = await getObjectMetadata({
    storageKey: file.storageKey,
  });

  if (metadata.size !== file.size) {
    const error = new Error("Uploaded file size does not match");
    error.statusCode = 400;
    throw error;
  }

  if (metadata.mimeType !== file.mimeType) {
    const error = new Error("Uploaded file type does not match");
    error.statusCode = 400;
    throw error;
  }

  // Retrieve actual file contents.
  const buffer = await getObjectBuffer({
    storageKey: file.storageKey,
  });

  // Validate actual file signature.
  await validateFileSignature({
    buffer,
    expectedMimeType: file.mimeType,
  });

  // Finalize upload only after validation succeeds.
  const completedFile = await File.findOneAndUpdate(
    {
      _id: file._id,
      organization: organizationId,
      uploadedBy: userId,
      status: "pending",
      isDeleted: false,
      uploadExpiresAt: { $gt: new Date() },
    },
    {
      $set: {
        status: "ready",
        uploadExpiresAt: null,
      },
    },
    { new: true, runValidators: true }
  );

  if (!completedFile) {
    const error = new Error("Upload has already been completed");
    error.statusCode = 409;
    throw error;
  }

  return completedFile;
};

export const getFiles = async ({
  organizationId,
  query,
}) => {
  const {
    page = 1,
    limit = 10,
    relatedModel,
    relatedDocument,
  } = query;

  const filter = {
    organization: organizationId,
    isDeleted: false,
    status: "ready",
  };

  // Filter files attached to a specific document.
  if (relatedModel && relatedDocument) {
    filter["relatedTo.model"] = relatedModel;
    filter["relatedTo.document"] = relatedDocument;
  }

  const skip = (page - 1) * limit;

  const [files, totalFiles] = await Promise.all([
    File.find(filter)
      .select("-storageKey -__v")
      .populate("uploadedBy", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    File.countDocuments(filter),
  ]);

  return {
    files,
    pagination: {
      totalFiles,
      currentPage: page,
      totalPages: Math.ceil(totalFiles / limit),
      limit,
      hasNextPage: page * limit < totalFiles,
      hasPreviousPage: page > 1,
    },
  };
};

export const getFileDownloadUrl = async ({ fileId, organizationId }) => {
  const file = await File.findOne({
    _id: fileId,
    organization: organizationId,
    status: "ready",
    isDeleted: false,
  });

  if (!file) {
    const error = new Error("File not found");
    error.statusCode = 404;
    throw error;
  }

  const downloadUrl = await generateDownloadUrl({
    storageKey: file.storageKey,
  });

  return {
    downloadUrl,
    expiresIn: 300,
  };
};

export const deleteFile = async ({ fileId, organizationId }) => {
  const file = await File.findOneAndUpdate(
    {
      _id: fileId,
      organization: organizationId,
      status: "ready",
      isDeleted: false,
    },
    {
      $set: {
        isDeleted: true,
        storageCleanupStatus: "pending",
      },
    },
    { new: true }
  );

  if (!file) {
    const error = new Error("File not found");
    error.statusCode = 404;
    throw error;
  }

  try {
    await deleteObject({ storageKey: file.storageKey });

    await File.updateOne(
      { _id: file._id },
      {
        $set: {
          storageCleanupStatus: "completed",
        },
      }
    );
  } catch (error) {
    // Keep cleanup status as pending for a future retry.
    throw error;
  }

  return { message: "File deleted successfully" };
};

export const retryFailedFileDeletions = async ({
  batchSize = 100,
} = {}) => {
  const pendingFiles = await File.find({
    isDeleted: true,
    storageCleanupStatus: "pending",
  })
    .select("_id storageKey")
    .limit(batchSize)
    .lean();

  let completed = 0;
  let failed = 0;

  for (const file of pendingFiles) {
    try {
      await deleteObject({ storageKey: file.storageKey });

      await File.updateOne(
        {
          _id: file._id,
          storageCleanupStatus: "pending",
        },
        {
          $set: {
            storageCleanupStatus: "completed",
          },
        }
      );

      completed++;
    } catch (error) {
      failed++;
    }
  }

  return {
    processed: pendingFiles.length,
    completed,
    failed,
  };
};

export const cleanupExpiredUploads = async ({
  batchSize = 100,
  now = new Date(),
} = {}) => {
  const expiredFiles = await File.find({
    status: "pending",
    isDeleted: false,
    uploadExpiresAt: { $lte: now },
  })
    .select("_id storageKey")
    .limit(batchSize)
    .lean();

  let deleted = 0;
  let failed = 0;

  for (const file of expiredFiles) {
    try {
      await deleteObject({ storageKey: file.storageKey });

      await File.updateOne(
        {
          _id: file._id,
          status: "pending",
          isDeleted: false,
        },
        {
          $set: {
            isDeleted: true,
            uploadExpiresAt: null,
          },
        }
      );

      deleted++;
    } catch (error) {
      failed++;
    }
  }

  return {
    processed: expiredFiles.length,
    deleted,
    failed,
  };
};

export const cleanupOrphanedObjects = async ({
  gracePeriodHours = 24,
  batchSize = 1000,
  now = new Date(),
} = {}) => {
  const cutoffDate = new Date(
    now.getTime() - gracePeriodHours * 60 * 60 * 1000
  );

  let continuationToken;
  let scanned = 0;
  let deleted = 0;
  let failed = 0;

  do {
    const result = await listObjects({
      continuationToken,
      maxKeys: batchSize,
    });

    const eligibleObjects = result.objects.filter(
      (object) =>
        object.Key &&
        object.LastModified &&
        object.LastModified < cutoffDate
    );

    scanned += eligibleObjects.length;

    const storageKeys = eligibleObjects.map((object) => object.Key);

    const existingFiles = storageKeys.length
      ? await File.find({
          storageKey: { $in: storageKeys },
        })
          .select("storageKey")
          .lean()
      : [];

    const existingKeys = new Set(
      existingFiles.map((file) => file.storageKey)
    );

    const orphanedObjects = eligibleObjects.filter(
      (object) => !existingKeys.has(object.Key)
    );

    for (const object of orphanedObjects) {
      try {
        await deleteObject({ storageKey: object.Key });
        deleted++;
      } catch (error) {
        failed++;
      }
    }

    continuationToken = result.nextContinuationToken;
  } while (continuationToken);

  return {
    scanned,
    deleted,
    failed,
  };
};