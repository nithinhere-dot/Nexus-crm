
import mongoose from "mongoose";

const { Schema, model, models } = mongoose;

const fileSchema = new Schema(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },

    originalName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },

    storageKey: {
      type: String,
      required: true,
      unique: true,
    },

    mimeType: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    size: {
      type: Number,
      required: true,
      min: 1,
    },

    uploadedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "ready"],
      default: "pending",
      required: true,
    },
    uploadExpiresAt: {
      type: Date,
      default: null,
    },
    relatedTo: {
      model: {
        type: String,
        enum: ["Customer", "Lead", "Deal"],
      },

      document: {
        type: Schema.Types.ObjectId,
      },
    },

    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    storageCleanupStatus: {
      type: String,
      enum: ["not_required", "pending", "completed"],
      default: "not_required",
      required: true,
      index: true,
   },
  },
  
  {
    timestamps: true,
  }
);

// Prevent partially populated relatedTo references.
fileSchema.pre("validate", function () {
  const hasModel = Boolean(this.relatedTo?.model);
  const hasDocument = Boolean(this.relatedTo?.document);

  if (hasModel !== hasDocument) {
    this.invalidate(
      "relatedTo",
      "Both relatedTo.model and relatedTo.document must be provided"
    );
  }
});

// Organization file listing.
fileSchema.index({
  organization: 1,
  isDeleted: 1,
  createdAt: -1,
});

// Files attached to a particular document.
fileSchema.index({
  organization: 1,
  "relatedTo.model": 1,
  "relatedTo.document": 1,
  isDeleted: 1,
});

const File = models.File || model("File", fileSchema);

export default File;
