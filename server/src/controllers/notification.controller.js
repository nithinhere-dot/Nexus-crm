
import {
  getNotifications,
  getUnreadNotificationCount,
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

