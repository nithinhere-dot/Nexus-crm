import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),

  PORT: z.coerce.number().int().positive().default(5000),

  S3_ENDPOINT: z.string().url().default("http://localhost:9000"),
  S3_REGION: z.string().default("us-east-1"),
  S3_ACCESS_KEY_ID: z.string().min(1, "S3 access key ID is required"),
  S3_SECRET_ACCESS_KEY: z.string().min(32, "S3 secret access key is required"),
  S3_BUCKET_NAME: z.string().min(1, "S3 bucket name is required"),

  CLIENT_URL: z.url().default("http://localhost:5173"),


  MONGODB_URI: z
    .string()
    .min(1, "MongoDB connection string is required")
    .refine(
      (value) =>
        value.startsWith("mongodb://") ||
        value.startsWith("mongodb+srv://"),
      "Invalid MongoDB connection string"
    ),

  JWT_SECRET: z.string().min(64, "JWT secret must contain at least 64 characters"),
});

const result = envSchema.safeParse(process.env);



if (!result.success) {
  console.error(
    "Invalid environment configuration:",
    result.error.flatten().fieldErrors
  );

  process.exit(1);
}

export const env = result.data;