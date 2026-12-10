
import mongoose from "mongoose";

const leadSchema = new mongoose.Schema(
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
      enum: ["new", "contacted", "qualified", "converted", "unqualified"],
      default: "new",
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

    convertedToCustomer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
    },

    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

leadSchema.index({ organization: 1, createdAt: -1 });
leadSchema.index({ organization: 1, status: 1 });

const Lead = mongoose.model("Lead", leadSchema);

export default Lead;
