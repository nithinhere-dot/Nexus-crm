import { beforeEach, describe, expect, it, vi } from "vitest";

import Customer from "../../src/models/Customer.js";
import Lead from "../../src/models/Lead.js";
import Deal from "../../src/models/Deal.js";
import File from "../../src/models/File.js";
import {
  deleteObject,
  generateDownloadUrl,
  generateUploadUrl,
  getObjectBuffer,
  getObjectMetadata,
  listObjects,
} from "../../src/services/storage.service.js";
import {
  completeUpload,
  cleanupExpiredUploads,
  cleanupOrphanedObjects,
  initiateUpload,
  getFiles,
  getFileDownloadUrl,
  retryFailedFileDeletions,
} from "../../src/services/file.service.js";

vi.mock("node:crypto", () => ({
  randomUUID: vi.fn(() => "upload-id"),
}));

vi.mock("../../src/models/Customer.js", () => ({
  default: { findOne: vi.fn() },
}));

vi.mock("../../src/models/Lead.js", () => ({
  default: { findOne: vi.fn() },
}));

vi.mock("../../src/models/Deal.js", () => ({
  default: { findOne: vi.fn() },
}));

vi.mock("../../src/models/File.js", () => ({
  default: {
    create: vi.fn(),
    updateOne: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
    find: vi.fn(),
    countDocuments: vi.fn(),
  },
}));

vi.mock("../../src/services/storage.service.js", () => ({
  deleteObject: vi.fn(),
  generateDownloadUrl: vi.fn(),
  generateUploadUrl: vi.fn(),
  getObjectBuffer: vi.fn(),
  getObjectMetadata: vi.fn(),
  listObjects: vi.fn(),
}));

describe("file service", () => {
  beforeEach(() => vi.resetAllMocks());

  it("initiates an upload and returns the file id and URL", async () => {
    const file = { _id: "file-1" };
    File.create.mockResolvedValue(file);
    generateUploadUrl.mockResolvedValue("https://upload.example");

    await expect(initiateUpload({
      fileData: {
        originalName: "invoice.pdf",
        mimeType: "application/pdf",
        size: 100,
      },
      organizationId: "org-1",
      userId: "user-1",
    })).resolves.toEqual({
      fileId: "file-1",
      uploadUrl: "https://upload.example",
      expiresIn: 300,
    });
  });

  it("rejects an invalid related document", async () => {
    Customer.findOne.mockResolvedValue(null);

    await expect(initiateUpload({
      fileData: {
        originalName: "invoice.pdf",
        mimeType: "application/pdf",
        size: 100,
        relatedTo: { model: "Customer", document: "missing" },
      },
      organizationId: "org-1",
      userId: "user-1",
    })).rejects.toMatchObject({
      statusCode: 404,
      message: "Related document not found",
    });
  });

  it("marks an upload deleted when URL generation fails", async () => {
    const file = { _id: "file-1" };
    File.create.mockResolvedValue(file);
    generateUploadUrl.mockRejectedValue(new Error("S3 unavailable"));

    await expect(initiateUpload({
      fileData: { originalName: "file.pdf", mimeType: "application/pdf", size: 100 },
      organizationId: "org-1",
      userId: "user-1",
    })).rejects.toThrow("S3 unavailable");
    expect(File.updateOne).toHaveBeenCalled();
  });

  it("completes an upload after validating metadata", async () => {
    const file = {
      _id: "file-1",
      storageKey: "org/file",
      size: 100,
      mimeType: "application/pdf",
    };
    const completed = { ...file, status: "ready" };
    File.findOne.mockResolvedValue(file);
    getObjectMetadata.mockResolvedValue({ size: 100, mimeType: "application/pdf" });
    getObjectBuffer.mockResolvedValue(Buffer.from("%PDF-1.7\n"));
    File.findOneAndUpdate.mockResolvedValue(completed);

    await expect(completeUpload({
      fileId: "file-1",
      organizationId: "org-1",
      userId: "user-1",
    })).resolves.toBe(completed);
  });

  it("rejects mismatched object metadata", async () => {
    File.findOne.mockResolvedValue({
      _id: "file-1",
      storageKey: "org/file",
      size: 100,
      mimeType: "application/pdf",
    });
    getObjectMetadata.mockResolvedValue({ size: 99, mimeType: "application/pdf" });

    await expect(completeUpload({
      fileId: "file-1",
      organizationId: "org-1",
      userId: "user-1",
    })).rejects.toMatchObject({
      statusCode: 400,
      message: "Uploaded file size does not match",
    });
    });
    it("retrieves organization files with pagination", async () => {
    const files = [
      { originalName: "invoice.pdf" },
      { originalName: "report.pdf" },
    ];

    const query = {
      page: 1,
      limit: 10,
    };

    const findQuery = {
      select: vi.fn().mockReturnThis(),
      populate: vi.fn().mockReturnThis(),
      sort: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue(files),

    };

    File.find.mockReturnValue(findQuery);
    File.countDocuments.mockResolvedValue(2);

    await expect(
      getFiles({
        organizationId: "org-1",
        query,
      })
    ).resolves.toEqual({
      files,
      pagination: {
        totalFiles: 2,
        currentPage: 1,
        totalPages: 1,
        limit: 10,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    expect(File.find).toHaveBeenCalledWith({
      organization: "org-1",
      isDeleted: false,
      status: "ready",
    });
  });

  it("generates a download URL for a ready organization file", async () => {
    File.findOne.mockResolvedValue({
      storageKey: "organizations/org-1/files/file-1",
    });
    generateDownloadUrl.mockResolvedValue("https://storage.example/download");

    await expect(getFileDownloadUrl({
      fileId: "file-1",
      organizationId: "org-1",
    })).resolves.toEqual({
      downloadUrl: "https://storage.example/download",
      expiresIn: 300,
    });

    expect(File.findOne).toHaveBeenCalledWith({
      _id: "file-1",
      organization: "org-1",
      status: "ready",
      isDeleted: false,
    });
    expect(generateDownloadUrl).toHaveBeenCalledWith({
      storageKey: "organizations/org-1/files/file-1",
    });
  });

  it("does not generate a download URL for a missing or unavailable file", async () => {
    File.findOne.mockResolvedValue(null);

    await expect(getFileDownloadUrl({
      fileId: "file-1",
      organizationId: "org-1",
    })).rejects.toMatchObject({
      statusCode: 404,
      message: "File not found",
    });
    expect(generateDownloadUrl).not.toHaveBeenCalled();
  });

  it("deletes expired uploads and marks their records deleted", async () => {
    const now = new Date("2026-12-22T00:00:00.000Z");
    const expiredFiles = [
      { _id: "file-1", storageKey: "organizations/org-1/files/file-1" },
      { _id: "file-2", storageKey: "organizations/org-1/files/file-2" },
    ];
    const findQuery = {
      select: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue(expiredFiles),
    };
    File.find.mockReturnValue(findQuery);

    await expect(cleanupExpiredUploads({ batchSize: 2, now })).resolves.toEqual({
      processed: 2,
      deleted: 2,
      failed: 0,
    });

    expect(File.find).toHaveBeenCalledWith({
      status: "pending",
      isDeleted: false,
      uploadExpiresAt: { $lte: now },
    });
    expect(findQuery.select).toHaveBeenCalledWith("_id storageKey");
    expect(findQuery.limit).toHaveBeenCalledWith(2);
    expect(deleteObject).toHaveBeenCalledTimes(2);
    expect(File.updateOne).toHaveBeenNthCalledWith(
      1,
      { _id: "file-1", status: "pending", isDeleted: false },
      { $set: { isDeleted: true, uploadExpiresAt: null } }
    );
    expect(File.updateOne).toHaveBeenNthCalledWith(
      2,
      { _id: "file-2", status: "pending", isDeleted: false },
      { $set: { isDeleted: true, uploadExpiresAt: null } }
    );
  });

  it("continues cleanup when deleting an expired object fails", async () => {
    const expiredFiles = [
      { _id: "file-1", storageKey: "organizations/org-1/files/file-1" },
      { _id: "file-2", storageKey: "organizations/org-1/files/file-2" },
    ];
    File.find.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue(expiredFiles),
    });
    deleteObject
      .mockRejectedValueOnce(new Error("Storage unavailable"))
      .mockResolvedValueOnce(undefined);

    await expect(cleanupExpiredUploads()).resolves.toEqual({
      processed: 2,
      deleted: 1,
      failed: 1,
    });

    expect(File.updateOne).toHaveBeenCalledOnce();
    expect(File.updateOne).toHaveBeenCalledWith(
      { _id: "file-2", status: "pending", isDeleted: false },
      { $set: { isDeleted: true, uploadExpiresAt: null } }
    );
  });

  it("returns zero counts when there are no expired uploads", async () => {
    File.find.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([]),
    });

    await expect(cleanupExpiredUploads()).resolves.toEqual({
      processed: 0,
      deleted: 0,
      failed: 0,
    });

    expect(deleteObject).not.toHaveBeenCalled();
    expect(File.updateOne).not.toHaveBeenCalled();
  });

  it("deletes old orphaned objects across storage pages", async () => {
    const now = new Date("2026-12-22T00:00:00.000Z");
    const oldDate = new Date("2026-12-20T00:00:00.000Z");
    const recentDate = new Date("2026-12-21T12:00:00.000Z");
    listObjects
      .mockResolvedValueOnce({
        objects: [
          { Key: "organizations/org-1/orphan-1", LastModified: oldDate },
          { Key: "organizations/org-1/known", LastModified: oldDate },
          { Key: "organizations/org-1/recent", LastModified: recentDate },
          { Key: "organizations/org-1/no-date" },
        ],
        nextContinuationToken: "page-2",
      })
      .mockResolvedValueOnce({
        objects: [
          { Key: "organizations/org-2/orphan-2", LastModified: oldDate },
        ],
      });

    const existingFilesQuery = {
      select: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([{ storageKey: "organizations/org-1/known" }]),
    };
    const secondPageFilesQuery = {
      select: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([]),
    };
    File.find
      .mockReturnValueOnce(existingFilesQuery)
      .mockReturnValueOnce(secondPageFilesQuery);

    await expect(cleanupOrphanedObjects({
      gracePeriodHours: 24,
      batchSize: 10,
      now,
    })).resolves.toEqual({
      scanned: 3,
      deleted: 2,
      failed: 0,
    });

    expect(listObjects).toHaveBeenNthCalledWith(1, {
      continuationToken: undefined,
      maxKeys: 10,
    });
    expect(listObjects).toHaveBeenNthCalledWith(2, {
      continuationToken: "page-2",
      maxKeys: 10,
    });
    expect(File.find).toHaveBeenNthCalledWith(1, {
      storageKey: {
        $in: [
          "organizations/org-1/orphan-1",
          "organizations/org-1/known",
        ],
      },
    });
    expect(File.find).toHaveBeenNthCalledWith(2, {
      storageKey: { $in: ["organizations/org-2/orphan-2"] },
    });
    expect(deleteObject).toHaveBeenCalledTimes(2);
    expect(deleteObject).toHaveBeenNthCalledWith(1, {
      storageKey: "organizations/org-1/orphan-1",
    });
    expect(deleteObject).toHaveBeenNthCalledWith(2, {
      storageKey: "organizations/org-2/orphan-2",
    });
  });

  it("counts failed orphan deletions and continues processing", async () => {
    listObjects.mockResolvedValue({
      objects: [
        { Key: "organizations/org-1/orphan-1", LastModified: new Date("2026-12-20") },
        { Key: "organizations/org-1/orphan-2", LastModified: new Date("2026-12-20") },
      ],
    });
    File.find.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([]),
    });
    deleteObject
      .mockRejectedValueOnce(new Error("Storage unavailable"))
      .mockResolvedValueOnce(undefined);

    await expect(cleanupOrphanedObjects({
      now: new Date("2026-12-22"),
    })).resolves.toEqual({
      scanned: 2,
      deleted: 1,
      failed: 1,
    });

    expect(deleteObject).toHaveBeenCalledTimes(2);
  });

  it("retries pending file deletions and marks them completed", async () => {
    const pendingFiles = [
      { _id: "file-1", storageKey: "organizations/org-1/file-1" },
      { _id: "file-2", storageKey: "organizations/org-1/file-2" },
    ];
    const findQuery = {
      select: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue(pendingFiles),
    };
    File.find.mockReturnValue(findQuery);

    await expect(retryFailedFileDeletions({ batchSize: 2 })).resolves.toEqual({
      processed: 2,
      completed: 2,
      failed: 0,
    });

    expect(File.find).toHaveBeenCalledWith({
      isDeleted: true,
      storageCleanupStatus: "pending",
    });
    expect(findQuery.select).toHaveBeenCalledWith("_id storageKey");
    expect(findQuery.limit).toHaveBeenCalledWith(2);
    expect(deleteObject).toHaveBeenNthCalledWith(1, {
      storageKey: "organizations/org-1/file-1",
    });
    expect(deleteObject).toHaveBeenNthCalledWith(2, {
      storageKey: "organizations/org-1/file-2",
    });
    expect(File.updateOne).toHaveBeenNthCalledWith(
      1,
      { _id: "file-1", storageCleanupStatus: "pending" },
      { $set: { storageCleanupStatus: "completed" } }
    );
    expect(File.updateOne).toHaveBeenNthCalledWith(
      2,
      { _id: "file-2", storageCleanupStatus: "pending" },
      { $set: { storageCleanupStatus: "completed" } }
    );
  });

  it("counts failed deletion retries and continues with remaining files", async () => {
    const pendingFiles = [
      { _id: "file-1", storageKey: "organizations/org-1/file-1" },
      { _id: "file-2", storageKey: "organizations/org-1/file-2" },
    ];
    File.find.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue(pendingFiles),
    });
    deleteObject
      .mockRejectedValueOnce(new Error("Storage unavailable"))
      .mockResolvedValueOnce(undefined);

    await expect(retryFailedFileDeletions()).resolves.toEqual({
      processed: 2,
      completed: 1,
      failed: 1,
    });

    expect(File.updateOne).toHaveBeenCalledOnce();
    expect(File.updateOne).toHaveBeenCalledWith(
      { _id: "file-2", storageCleanupStatus: "pending" },
      { $set: { storageCleanupStatus: "completed" } }
    );
  });

  it("returns zero counts when there are no pending file deletions", async () => {
    File.find.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([]),
    });

    await expect(retryFailedFileDeletions()).resolves.toEqual({
      processed: 0,
      completed: 0,
      failed: 0,
    });

    expect(deleteObject).not.toHaveBeenCalled();
    expect(File.updateOne).not.toHaveBeenCalled();
  });
});
