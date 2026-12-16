
import {
  getNotifications,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
} from "../services/notification.service.js";

export const getNotificationsController = async (req, res) => {
  const result = await getNotifications({
    recipient: req.user.id,
    organizationId: req.organization._id,
    page: req.validatedQuery.page,
    limit: req.validatedQuery.limit,
    isRead: req.validatedQuery.isRead,
  });

  res.status(200).json({
    status: "success",
    results: result.notifications.length,
    data: result,
  });
};


export const getUnreadNotificationCountController = async (req, res) => {
  const count = await getUnreadNotificationCount({
    recipient: req.user.id,
    organizationId: req.organization._id,
  });

  res.status(200).json({
    status: "success",
    data: {
      unreadCount: count,
    },
  });
};


export const markNotificationAsReadController = async (req, res) => {
  const notification = await markNotificationAsRead({
    notificationId: req.params.notificationId,
    recipient: req.user.id,
    organizationId: req.organization._id,
  });

  res.status(200).json({
    status: "success",
    message: "Notification marked as read",
    data: {
      notification,
    },
  });
};


export const markAllNotificationsAsReadController = async (req, res) => {
  const result = await markAllNotificationsAsRead({
    recipient: req.user.id,
    organizationId: req.organization._id,
  });

  res.status(200).json({
    status: "success",
    message: "All notifications marked as read",
    data: result,
  });
};


export const deleteNotificationController = async (req, res) => {
  await deleteNotification({
    notificationId: req.params.notificationId,
    recipient: req.user.id,
    organizationId: req.organization._id,
  });

  res.status(200).json({
    status: "success",
    message: "Notification deleted successfully",
  });
};

