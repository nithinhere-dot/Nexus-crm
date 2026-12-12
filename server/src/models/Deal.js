
import mongoose from "mongoose";

const dealSchema = new mongoose.Schema(
  {
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },

    value: {
      type: Number,
      required: true,
      min: 0,
    },

    currency: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      match: /^[A-Z]{3}$/,
      default: "INR",
    },

    stage: {
      type: String,
      enum: [
        "qualification",
        "proposal",
        "negotiation",
        "won",
        "lost",
      ],
      default: "qualification",
    },

    expectedCloseDate: {
      type: Date,
      default: null,
    },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Support organization-level Deal queries.
dealSchema.index({
  organization: 1,
  isDeleted: 1,
  createdAt: -1,
});

// Support filtering Deals by Customer.
dealSchema.index({
  organization: 1,
  customer: 1,
});

// Support filtering Deals by pipeline stage.
dealSchema.index({
  organization: 1,
  stage: 1,
});

const Deal = mongoose.model("Deal", dealSchema);

export default Deal;
