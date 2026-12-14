import mongoose from "mongoose";

const membershipSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },

    role: {
      type: String,
      enum: ["owner", "admin", "manager", "salesperson"],
      default: "salesperson",
      required: true,
    },

    status: {
      type: String,
      enum: ["active", "invited", "suspended","removed"],
      default: "active",
    },
  },
  {
    timestamps: true,
  }
);

membershipSchema.index(
  { user: 1, organization: 1 },
  { unique: true }
);

const Membership = mongoose.model("Membership", membershipSchema);

export default Membership;