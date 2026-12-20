
import { z } from "zod";

const allowedMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid ID");

export const createFileSchema = z.object({
  originalName: z
    .string()
    .trim()
    .min(1)
    .max(255),

  mimeType: z
    .string()
    .trim()
    .refine(
      (value) => allowedMimeTypes.includes(value),
      "Unsupported file type"
    ),

  size: z
    .number()
    .int()
    .positive()
    .max(MAX_FILE_SIZE, "File size cannot exceed 10 MB"),

  relatedTo: z
    .object({
        model: z.enum(["Customer", "Lead", "Deal"]).optional(),
        document: objectIdSchema.optional(),
    })
    .optional()
    .superRefine((value, ctx) => {
        if (Boolean(value.model) !== Boolean(value.document)) {
        ctx.addIssue({
            code: "custom",
            message: "Both model and document must be provided",
        });
        }
    }),
});
