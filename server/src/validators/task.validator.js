
import mongoose from "mongoose";
import { z } from "zod";

const objectIdSchema = z
  .string()
  .refine((value) => mongoose.isValidObjectId(value), {
    message: "Invalid ID",
  });

export const createTaskSchema = z.object({
  title: z.string().trim().min(1).max(150),

  description: z.string().trim().max(2000).optional(),

  assignedTo: objectIdSchema.optional(),

  dueDate: z.coerce.date().nullable().optional(),

  priority: z
    .enum(["low", "medium", "high", "urgent"])
    .optional(),

  relatedTo: z
    .object({
      model: z.enum(["Customer", "Lead", "Deal"]),
      document: objectIdSchema,
    })
    .strict()
    .optional(),
}).strict();

export const updateTaskSchema = z.object({
    title: z.string().trim().min(1).max(150).optional(),

    description: z.string().trim().max(2000).optional(),

    assignedTo: objectIdSchema.optional(),

    dueDate: z.coerce.date().nullable().optional(),

    priority: z
      .enum(["low", "medium", "high", "urgent"])
      .optional(),

    status: z
      .enum(["pending", "in_progress", "completed", "cancelled"])
      .optional(),

    relatedTo: z
      .object({
        model: z.enum(["Customer", "Lead", "Deal"]),
        document: objectIdSchema,
      })
      .nullable()
      .optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export const updateTaskStatusSchema = z
  .object({
    status: z.enum([
      "pending",
      "in_progress",
      "completed",
      "cancelled",
    ]),
  })
  .strict();
