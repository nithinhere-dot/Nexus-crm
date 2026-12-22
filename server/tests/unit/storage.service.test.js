import { beforeEach, describe, expect, it, vi } from "vitest";

import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import storageClient from "../../src/config/storage.js";
import {
  deleteObject,
  generateDownloadUrl,
  generateUploadUrl,
  getObjectMetadata,
  listObjects,
} from "../../src/services/storage.service.js";

vi.mock("@aws-sdk/client-s3", () => ({
  PutObjectCommand: vi.fn(function (input) { this.input = input; }),
  GetObjectCommand: vi.fn(function (input) { this.input = input; }),
  HeadObjectCommand: vi.fn(function (input) { this.input = input; }),
  DeleteObjectCommand: vi.fn(function (input) { this.input = input; }),
  ListObjectsV2Command: vi.fn(function (input) { this.input = input; }),
}));

vi.mock("@aws-sdk/s3-request-presigner", () => ({
  getSignedUrl: vi.fn(),
}));

vi.mock("../../src/config/storage.js", () => ({
  default: { send: vi.fn() },
}));

vi.mock("../../src/config/env.js", () => ({
  env: { S3_BUCKET_NAME: "test-bucket" },
}));

describe("storage service", () => {
  beforeEach(() => vi.resetAllMocks());

  it("generates an upload URL", async () => {
    getSignedUrl.mockResolvedValue("https://upload.example");

    await expect(generateUploadUrl({
      storageKey: "file.pdf",
      mimeType: "application/pdf",
      size: 100,
    })).resolves.toBe("https://upload.example");

    expect(getSignedUrl.mock.calls[0][1].input).toEqual({
      Bucket: "test-bucket",
      Key: "file.pdf",
      ContentType: "application/pdf",
      IfNoneMatch: "*",
    });
    expect(getSignedUrl.mock.calls[0][2]).toMatchObject({
      expiresIn: 300,
      signableHeaders: new Set(["if-none-match"]),
    });
  });

  it("generates a download URL", async () => {
    getSignedUrl.mockResolvedValue("https://download.example");

    await expect(generateDownloadUrl({ storageKey: "file.pdf" }))
      .resolves.toBe("https://download.example");
  });

  it("normalizes object metadata", async () => {
    storageClient.send.mockResolvedValue({
      ContentLength: 100,
      ContentType: "application/pdf",
      ETag: "etag-1",
      LastModified: "2026-01-01",
    });

    await expect(getObjectMetadata({ storageKey: "file.pdf" }))
      .resolves.toEqual({
        size: 100,
        mimeType: "application/pdf",
        etag: "etag-1",
        lastModified: "2026-01-01",
      });
  });

  it("deletes an object", async () => {
    storageClient.send.mockResolvedValue(undefined);

    await expect(deleteObject({ storageKey: "file.pdf" })).resolves.toBeUndefined();
    expect(storageClient.send).toHaveBeenCalledOnce();
  });

  it("lists objects and returns the continuation token", async () => {
    const objects = [{ Key: "organizations/org-1/file.pdf" }];
    storageClient.send.mockResolvedValue({
      Contents: objects,
      NextContinuationToken: "next-page",
      IsTruncated: true,
    });

    await expect(listObjects({
      continuationToken: "current-page",
      maxKeys: 25,
    })).resolves.toEqual({
      objects,
      nextContinuationToken: "next-page",
      isTruncated: true,
    });

    expect(storageClient.send.mock.calls[0][0].input).toEqual({
      Bucket: "test-bucket",
      Prefix: "organizations/",
      MaxKeys: 25,
      ContinuationToken: "current-page",
    });
  });

  it("uses the default page size and handles an empty object list", async () => {
    storageClient.send.mockResolvedValue({});

    await expect(listObjects()).resolves.toEqual({
      objects: [],
      nextContinuationToken: undefined,
      isTruncated: undefined,
    });

    expect(storageClient.send.mock.calls[0][0].input).toEqual({
      Bucket: "test-bucket",
      Prefix: "organizations/",
      MaxKeys: 1000,
      ContinuationToken: undefined,
    });
  });
});
