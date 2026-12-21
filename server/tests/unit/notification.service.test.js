import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  save: vi.fn(),
}));

import Notification from "../../src/models/Notification.js";
import {
  createNotification,
  deleteNotification,
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from "../../src/services/notification.service.js";

vi.mock("../../src/models/Notification.js", () => ({
  default: class Notification {
    constructor(data) {
      Object.assign(this, data);
      this.save = mocks.save;
    }
  },
}));

vi.mock("../../src/socket/socket.server.js", () => ({
  getIO: vi.fn(),
}));

describe("notification service", () => {
  beforeEach(() => vi.resetAllMocks());

  it("creates a notification", async () => {
    await expect(createNotification({
      recipient: "user-1",
      organization: "org-1",
      type: "task_assigned",
      title: "Task",
      message: "Assigned",
    })).resolves.toMatchObject({
      recipient: "user-1",
      organization: "org-1",
    });
    expect(mocks.save).toHaveBeenCalledWith({ session: null });
  });

  it("gets paginated notifications", async () => {
    const query = {
      sort: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([]),
    };
    Notification.find = vi.fn().mockReturnValue(query);
    Notification.countDocuments = vi.fn().mockResolvedValue(0);

    const result = await getNotifications({
      recipient: "user-1",
      organizationId: "org-1",
    });

    expect(result.notifications).toEqual([]);
    expect(result.pagination.totalNotifications).toBe(0);
  });

  it("counts unread notifications", async () => {
    Notification.countDocuments = vi.fn().mockResolvedValue(3);

    await expect(getUnreadNotificationCount({
      recipient: "user-1",
      organizationId: "org-1",
    })).resolves.toBe(3);
  });

  it("marks all unread notifications as read", async () => {
    Notification.updateMany = vi.fn().mockResolvedValue({ modifiedCount: 2 });

    await expect(markAllNotificationsAsRead({
      recipient: "user-1",
      organizationId: "org-1",
    })).resolves.toEqual({ modifiedCount: 2 });
  });

  it("throws 404 when marking a missing notification", async () => {
    Notification.findOneAndUpdate = vi.fn().mockResolvedValue(null);
    Notification.findOne = vi.fn().mockResolvedValue(null);

    await expect(markNotificationAsRead({
      notificationId: "missing",
      recipient: "user-1",
      organizationId: "org-1",
    })).rejects.toMatchObject({ statusCode: 404, message: "Notification not found" });
  });

  it("throws 404 when deleting a missing notification", async () => {
    Notification.findOneAndDelete = vi.fn().mockResolvedValue(null);

    await expect(deleteNotification({
      notificationId: "missing",
      recipient: "user-1",
      organizationId: "org-1",
    })).rejects.toMatchObject({ statusCode: 404, message: "Notification not found" });
  });
});
