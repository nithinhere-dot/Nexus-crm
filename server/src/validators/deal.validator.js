
import { z } from "zod";

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID");

export const createDealSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Deal title is required")
    .max(150),

  customer: objectIdSchema,

  value: z
    .number()
    .finite()
    .min(0, "Deal value cannot be negative"),

  currency: z
    .string()
    .trim()
    .length(3, "Currency must be a 3-letter code")
    .regex(/^[A-Za-z]{3}$/, "Invalid currency code")
    .transform((value) => value.toUpperCase())
    .default("INR"),

  expectedCloseDate: z
    .iso
    .datetime()
    .nullable()
    .optional(),

  assignedTo: objectIdSchema.nullable().optional(),

  description: z
    .string()
    .trim()
    .max(2000)
    .optional(),
});

export const updateDealSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1)
      .max(150)
      .optional(),

    customer: objectIdSchema.optional(),

    value: z
      .number()
      .finite()
      .min(0)
      .optional(),

    currency: z
      .string()
      .trim()
      .length(3)
      .regex(/^[A-Za-z]{3}$/)
      .transform((value) => value.toUpperCase())
      .optional(),

    stage: z
      .enum([
        "qualification",
        "proposal",
        "negotiation",
        "won",
        "lost",
      ])
      .optional(),

    expectedCloseDate: z
      .iso
      .datetime()
      .nullable()
      .optional(),

    assignedTo: objectIdSchema.nullable().optional(),

    description: z
      .string()
      .trim()
      .max(2000)
      .optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );
