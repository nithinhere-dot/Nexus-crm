
import { z } from "zod";

export const createCustomerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Customer name must contain at least 2 characters")
    .max(150, "Customer name cannot exceed 150 characters"),

  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .max(254)
    .optional()
    .or(z.literal("")),

  phone: z
    .string()
    .trim()
    .max(20, "Phone number cannot exceed 20 characters")
    .optional()
    .or(z.literal("")),

  jobTitle: z
    .string()
    .trim()
    .max(100)
    .optional(),

  source: z
    .enum(["website", "referral", "social_media", "other"])
    .optional(),
});



export const updateCustomerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Customer name must contain at least 2 characters")
      .max(150, "Customer name cannot exceed 150 characters")
      .optional(),

    email: z
      .string()
      .trim()
      .email("Invalid email address")
      .max(254)
      .optional()
      .or(z.literal("")),

    phone: z
      .string()
      .trim()
      .max(20, "Phone number cannot exceed 20 characters")
      .optional()
      .or(z.literal("")),

    jobTitle: z
      .string()
      .trim()
      .max(100)
      .optional(),

    source: z
      .enum(["website", "referral", "social_media", "other"])
      .optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field must be provided"
  );
