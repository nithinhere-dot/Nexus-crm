
import { z } from "zod";

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID");

export const dealQuerySchema = z.object({
  page: z.coerce
    .number()
    .int()
    .min(1)
    .default(1),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .default(10),

  search: z
    .string()
    .trim()
    .default(""),

  sortBy: z
    .enum([
      "title",
      "value",
      "stage",
      "expectedCloseDate",
      "createdAt",
      "updatedAt",
    ])
    .default("createdAt"),

  sortOrder: z
    .enum(["asc", "desc"])
    .default("desc"),

  stage: z
    .enum([
      "qualification",
      "proposal",
      "negotiation",
      "won",
      "lost",
    ])
    .optional(),

  customer: objectIdSchema.optional(),

  assignedTo: z
    .union([objectIdSchema, z.literal("unassigned")])
    .optional(),

  minValue: z.coerce
    .number()
    .finite()
    .min(0)
    .optional(),

  maxValue: z.coerce
    .number()
    .finite()
    .min(0)
    .optional(),
}).refine(
  (data) =>
    data.minValue === undefined ||
    data.maxValue === undefined ||
    data.minValue <= data.maxValue,
  {
    message: "Minimum value cannot exceed maximum value",
    path: ["maxValue"],
  }
);
