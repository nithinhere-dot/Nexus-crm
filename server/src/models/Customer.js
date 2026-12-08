
import mongoose from "mongoose";

const customerSchema = new mongoose.Schema(
  {
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },

    phone: {
      type: String,
      trim: true,
      maxlength: 20,
    },

    company: {
      type: String,
      trim: true,
      maxlength: 150,
    },

    jobTitle: {
      type: String,
      trim: true,
      maxlength: 100,
    },

    source: {
      type: String,
      enum: ["website", "referral", "social_media", "other"],
      default: "other",
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

// Efficiently retrieve customers within an organization.
customerSchema.index({ organization: 1, createdAt: -1 });

const Customer = mongoose.model("Customer", customerSchema);

export default Customer;
