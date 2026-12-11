
import { z } from "zod";

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Invalid email address")
  .max(254)
  .or(z.literal(""));

const leadFields = {
  name: z.string().trim().min(1).max(150),

  email: emailSchema.optional(),

  phone: z.string().trim().max(20).optional(),

  company: z.string().trim().max(150).optional(),

  jobTitle: z.string().trim().max(100).optional(),

  source: z.enum(["website", "referral", "social_media", "other"]),
};

export const createLeadSchema = z.object({
  name: leadFields.name,
  email: leadFields.email,
  phone: leadFields.phone,
  company: leadFields.company,
  jobTitle: leadFields.jobTitle,
  source: leadFields.source.optional(),
});


export const updateLeadSchema = z
  .object({
    name: leadFields.name.optional(),
    email: leadFields.email,
    phone: leadFields.phone,
    company: leadFields.company,
    jobTitle: leadFields.jobTitle,
    source: leadFields.source.optional(),

    status: z.enum([
      "new",
      "contacted",
      "qualified",
      "converted",
      "unqualified",
    ]).optional(),

    assignedTo: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid user ID")
      .nullable()
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });
