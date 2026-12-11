
import { z } from "zod";

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID");

const leadQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),

    limit: z.coerce.number().int().min(1).max(100).default(10),

    search: z.string().trim().max(100).optional(),

    sortBy: z
      .enum(["createdAt", "name"])
      .default("createdAt"),

    sortOrder: z.enum(["asc", "desc"]).default("desc"),

    status: z
      .enum(["new", "contacted", "qualified", "converted", "unqualified"])
      .optional(),

    source: z
      .enum(["website", "referral", "social_media", "other"])
      .optional(),

    assignedTo: z
      .union([objectIdSchema, z.literal("unassigned")])
      .optional(),

    createdBy: objectIdSchema.optional(),

    createdAfter: z.coerce.date().optional(),

    createdBefore: z.coerce.date().optional(),
  })
  .refine(
    (data) =>
      !data.createdAfter ||
      !data.createdBefore ||
      data.createdAfter <= data.createdBefore,
    {
      message: "createdAfter must be before or equal to createdBefore",
      path: ["createdBefore"],
    }
  );

export default leadQuerySchema;
