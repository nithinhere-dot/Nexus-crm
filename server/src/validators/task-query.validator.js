
import mongoose from "mongoose";
import { z } from "zod";

const objectIdSchema = z
  .string()
  .refine((value) => mongoose.isValidObjectId(value), {
    message: "Invalid ID",
  });

export const taskQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),

    limit: z.coerce.number().int().min(1).max(100).default(10),

    search: z.string().trim().max(100).optional(),

    sortBy: z
      .enum(["createdAt", "updatedAt", "dueDate", "title"])
      .default("createdAt"),

    sortOrder: z.enum(["asc", "desc"]).default("desc"),

    status: z
      .enum(["pending", "in_progress", "completed", "cancelled"])
      .optional(),

    priority: z.enum(["low", "medium", "high", "urgent"]).optional(),

    assignedTo: objectIdSchema.optional(),

    createdBy: objectIdSchema.optional(),

    assignedBy: objectIdSchema.optional(),

    dueAfter: z.coerce.date().optional(),

    dueBefore: z.coerce.date().optional(),

    view: z
      .enum(["myTasks", "createdByMe", "assignedByMe"])
      .optional(),
  })
  .strict()
  .refine(
    (data) =>
      !data.dueAfter ||
      !data.dueBefore ||
      data.dueAfter <= data.dueBefore,
    {
      message: "dueAfter must be before or equal to dueBefore",
      path: ["dueAfter"],
    }
  );
