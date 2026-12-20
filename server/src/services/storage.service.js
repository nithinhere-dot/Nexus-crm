import {
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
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