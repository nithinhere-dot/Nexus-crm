
import mongoose, { trusted } from "mongoose";

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },

    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    assignedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    dueDate: {
      type: Date,
      default: null,
    },

    priority: {
      type: String,
      enum: ["low", "medium", "high", "urgent"],
      default: "medium",
    },

    status: {
      type: String,
      enum: ["pending", "in_progress", "completed", "cancelled"],
      default: "pending",
    },

    relatedTo: {
      model: {
        type: String,
        enum: ["Customer", "Lead", "Deal"],
      },

      document: {
        type: mongoose.Schema.Types.ObjectId,
        refPath: "relatedTo.model",
      },
    },

    completedAt: {
      type: Date,
      default: null,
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

// Organization task listing and filtering.
taskSchema.index({
  organization: 1,
  status: 1,
  dueDate: 1,
});

// Assigned user's task listing.
taskSchema.index({
  organization: 1,
  assignedTo: 1,
  status: 1,
});

// Creator's task listing.
taskSchema.index({
  organization: 1,
  createdBy: 1,
});

const Task = mongoose.model("Task", taskSchema);

export default Task;
