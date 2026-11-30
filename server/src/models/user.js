import mongoose from "mongoose";
import { hashPassword } from "../services/password.service.js";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      unique: true,
    },

    password: {
      type: String,
      required: true,
      select: false,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    isEmailVerified: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);
  userSchema.pre("save", async function () {
    if (!this.isModified("password")) {
      return;
    }

    this.password = await hashPassword(this.password);
  });

const User = mongoose.model("User", userSchema);

export default User;