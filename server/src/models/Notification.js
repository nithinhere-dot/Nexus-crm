
import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },
    type: {
      type: String,
      enum: [
        "task_assigned",
        "task_reassigned",
        "task_due",
        "lead_assigned",
        "deal_assigned",
        "deal_updated",
      ],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    relatedTo: {
      model: {
        type: String,
        enum: ["Task", "Lead", "Deal"],
      },
      document: {
        type: mongoose.Schema.Types.ObjectId,
        refPath: "relatedTo.model",
      },
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Efficiently retrieve a user's notifications.
notificationSchema.index({
  recipient: 1,
  organization: 1,
  createdAt: -1,
});

// Efficiently retrieve unread notifications.
notificationSchema.index({
  recipient: 1,
  organization: 1,
  isRead: 1,
});

const Notification = mongoose.model("Notification", notificationSchema);

export default Notification;
