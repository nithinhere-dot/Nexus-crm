
import Notification from "../models/Notification.js";
import {getIO} from "../socket/socket.server.js"

// Create a notification for a recipient.

export const createNotification = async ({
  recipient,
  organization,
  type,
  title,
  message,
  relatedTo,
  session = null,
}) => {
  const notification = new Notification({
    recipient,
    organization,
    type,
    title,
    message,
    ...(relatedTo && { relatedTo }),
  });

  await notification.save({ session });


  return notification;
};


// Get notifications belonging to a user in an organization.
export const getNotifications = async ({
  recipient,
  organizationId,
  page = 1,
  limit = 10,
  isRead,
}) => {
  const skip = (page - 1) * limit;

  const filter = {
    recipient,
    organization: organizationId,
  };

  if (isRead !== undefined) {
    filter.isRead = isRead;
  }

  const [notifications, totalNotifications] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),

    Notification.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(totalNotifications / limit);

  return {
    notifications,
    pagination: {
      currentPage: page,
      limit,
      totalNotifications,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
};

// Get the number of unread notifications.
export const getUnreadNotificationCount = async ({
  recipient,
  organizationId,
}) => {
  return Notification.countDocuments({
    recipient,
    organization: organizationId,
    isRead: false,
  });
};

// Mark a single notification as read.
export const markNotificationAsRead = async ({
  notificationId,
  recipient,
  organizationId,
}) => {
  let notification = await Notification.findOneAndUpdate(
    {
      _id: notificationId,
      recipient,
      organization: organizationId,
      isRead: false,
    },
    {
      $set: {
        isRead: true,
        readAt: new Date(),
      },
    },
    {
      new: true,
      runValidators: true,
    }
  );

  // If it was already read, return the existing notification.
  if (!notification) {
    notification = await Notification.findOne({
      _id: notificationId,
      recipient,
      organization: organizationId,
    });
  }

  if (!notification) {
    const error = new Error("Notification not found");
    error.statusCode = 404;
    throw error;
  }

  return notification;
};

// Mark all unread notifications as read.
export const markAllNotificationsAsRead = async ({
  recipient,
  organizationId,
}) => {
  const result = await Notification.updateMany(
    {
      recipient,
      organization: organizationId,
      isRead: false,
    },
    {
      $set: {
        isRead: true,
        readAt: new Date(),
      },
    }
  );

  return {
    modifiedCount: result.modifiedCount,
  };
};

// Delete a notification.
export const deleteNotification = async ({
  notificationId,
  recipient,
  organizationId,
}) => {
  const notification = await Notification.findOneAndDelete({
    _id: notificationId,
    recipient,
    organization: organizationId,
  });

  if (!notification) {
    const error = new Error("Notification not found");
    error.statusCode = 404;
    throw error;
  }

  return notification;
};
