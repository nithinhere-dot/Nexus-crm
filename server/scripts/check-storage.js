
import {
  HeadBucketCommand,
} from "@aws-sdk/client-s3";

import storageClient from "../src/config/storage.js";
import { env } from "../src/config/env.js";

try {
  await storageClient.send(
    new HeadBucketCommand({
      Bucket: env.S3_BUCKET_NAME,
    })
  );

  console.log("Storage connection successful.");
  console.log(`Bucket: ${env.S3_BUCKET_NAME}`);
  console.log(`Endpoint: ${env.S3_ENDPOINT}`);
} catch (error) {
  console.error("Storage connection failed:", error.message);
  process.exitCode = 1;
} finally {
  storageClient.destroy();
}
