import {
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
} from "@aws-sdk/client-s3";

import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import storageClient from "../config/storage.js";
import { env } from "../config/env.js";



const BUCKET = env.S3_BUCKET_NAME;

export const generateUploadUrl = async ({
  storageKey,
  mimeType,
  size,
}) => {
  const command = new PutObjectCommand({
    Bucket: BUCKET,
    Key: storageKey,
    ContentType: mimeType,
    ContentLength: size,
  });

  const uploadUrl = await getSignedUrl(
    storageClient,
    command,
    {
      expiresIn: 300, // 5 minutes
    }
  );

  return uploadUrl;
};


export const generateDownloadUrl = async ({ storageKey }) => {
  const command = new GetObjectCommand({
    Bucket: BUCKET,
    Key: storageKey,
  });

  const downloadUrl = await getSignedUrl(
    storageClient,
    command,
    {
      expiresIn: 300,
    }
  );

  return downloadUrl;
};

export const getObjectMetadata = async ({ storageKey }) => {
  const command = new HeadObjectCommand({
    Bucket: BUCKET,
    Key: storageKey,
  });

  const metadata = await storageClient.send(command);

  return {
    size: metadata.ContentLength,
    mimeType: metadata.ContentType,
    etag: metadata.ETag,
    lastModified: metadata.LastModified,
  };
};

export const deleteObject = async ({ storageKey }) => {
  const command = new DeleteObjectCommand({
    Bucket: BUCKET,
    Key: storageKey,
  });

  await storageClient.send(command);
};

export const listObjects = async ({
  continuationToken,
  maxKeys = 1000,
} = {}) => {
  const command = new ListObjectsV2Command({
    Bucket: BUCKET,
    Prefix: "organizations/",
    MaxKeys: maxKeys,
    ContinuationToken: continuationToken,
  });

  const result = await storageClient.send(command);

  return {
    objects: result.Contents ?? [],
    nextContinuationToken: result.NextContinuationToken,
    isTruncated: result.IsTruncated,
  };
};

export const getObjectBuffer = async ({ storageKey }) => {
  const command = new GetObjectCommand({
    Bucket: BUCKET,
    Key: storageKey,
  });

  const result = await storageClient.send(command);

  const bytes = await result.Body.transformToByteArray();

  return Buffer.from(bytes);
};