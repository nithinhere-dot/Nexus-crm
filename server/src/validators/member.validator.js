
import mongoose from "mongoose";
import { z } from "zod";

export const addMemberSchema = z
  .object({
    email: z.string().trim().email().toLowerCase(),
    role: z.enum(["admin", "manager", "salesperson"]),
  })
  .strict();

export const updateMemberRoleSchema = z
  .object({
    role: z.enum(["admin", "manager", "salesperson"]),
  })
  .strict();
