
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createServer } from "node:http";
import mongoose from "mongoose";
import { io as createClient } from "socket.io-client";

import Lead from "../../src/models/Lead.js";
import Membership from "../../src/models/Membership.js";
import Notification from "../../src/models/Notification.js";

// Mock only socket authentication.
// Database and Socket.IO communication remain real.
vi.mock("../../src/socket/socket.middleware.js", () => ({
  authenticateSocket: (socket, next) => {
    socket.data.user = {
      id: socket.handshake.auth.userId,
    };

    next();
  },
}));

const { initializeSocketServer } = await import(
  "../../src/socket/socket.server.js"
);

const { updateLead } = await import(
  "../../src/services/lead.service.js"
);

describe("Lead service - updateLead", () => {
  let httpServer;
  let io;
  let client;

  const organizationId = new mongoose.Types.ObjectId();
  const updaterId = new mongoose.Types.ObjectId();
  const oldAssigneeId = new mongoose.Types.ObjectId();
  const newAssigneeId = new mongoose.Types.ObjectId();

  beforeEach(async () => {
    httpServer = createServer();

    io = initializeSocketServer(httpServer);

    await new Promise((resolve) => {
      httpServer.listen(0, resolve);
    });
  });

  afterEach(async () => {
    if (client) {
      client.disconnect();
      client = null;
    }

    if (io) {
      await new Promise((resolve) => io.close(resolve));
      io = null;
    }

    vi.restoreAllMocks();
  });

  // 1. Successful reassignment with notification and socket event.
  it("should reassign a lead, persist a notification, and emit a socket event", async () => {
    await Membership.create({
      user: newAssigneeId,
      organization: organizationId,
      role: "salesperson",
      status: "active",
    });

    const lead = await Lead.create({
      organization: organizationId,
      name: "Test Lead",
      createdBy: updaterId,
      assignedTo: oldAssigneeId,
    });

    client = createClient(
      `http://localhost:${httpServer.address().port}`,
      {
        transports: ["websocket"],
        reconnection: false,
        auth: {
          userId: newAssigneeId.toString(),
        },
      }
    );

    await new Promise((resolve, reject) => {
      client.once("connect", resolve);
      client.once("connect_error", reject);
    });

    const eventReceived = new Promise((resolve) => {
      client.once("notification:new", resolve);
    });

    const updatedLead = await updateLead({
      organizationId,
      userId: updaterId,
      leadId: lead._id,
      data: {
        assignedTo: newAssigneeId,
      },
    });

    const receivedNotification = await eventReceived;

    const savedNotification = await Notification.findOne({
      recipient: newAssigneeId,
      type: "lead_assigned",
    });

    expect(updatedLead.assignedTo.toString()).toBe(
      newAssigneeId.toString()
    );

    expect(savedNotification).not.toBeNull();

    expect(receivedNotification.type).toBe("lead_assigned");

    expect(receivedNotification.recipient.toString()).toBe(
      newAssigneeId.toString()
    );
  });

  // 2. Self-assignment should not trigger a notification.
  it("should not create a notification when the updater assigns the lead to themselves", async () => {
    await Membership.create({
      user: updaterId,
      organization: organizationId,
      role: "owner",
      status: "active",
    });

    const lead = await Lead.create({
      organization: organizationId,
      name: "Self Assignment Lead",
      createdBy: updaterId,
      assignedTo: oldAssigneeId,
    });

    const updatedLead = await updateLead({
      organizationId,
      userId: updaterId,
      leadId: lead._id,
      data: {
        assignedTo: updaterId,
      },
    });

    const notificationCount = await Notification.countDocuments({
      recipient: updaterId,
      type: "lead_assigned",
    });

    expect(updatedLead.assignedTo.toString()).toBe(
      updaterId.toString()
    );

    expect(notificationCount).toBe(0);
  });

  // 3. Keeping the same assignee should not trigger a notification.
  it("should not create a notification when the assignee has not changed", async () => {
    await Membership.create({
      user: oldAssigneeId,
      organization: organizationId,
      role: "salesperson",
      status: "active",
    });

    const lead = await Lead.create({
      organization: organizationId,
      name: "Existing Assignee Lead",
      createdBy: updaterId,
      assignedTo: oldAssigneeId,
    });

    const updatedLead = await updateLead({
      organizationId,
      userId: updaterId,
      leadId: lead._id,
      data: {
        assignedTo: oldAssigneeId,
      },
    });

    const notificationCount = await Notification.countDocuments({
      recipient: oldAssigneeId,
      type: "lead_assigned",
    });

    expect(updatedLead.assignedTo.toString()).toBe(
      oldAssigneeId.toString()
    );

    expect(notificationCount).toBe(0);
  });

  // 4. Removing an assignee should not trigger a notification.
  it("should remove the assignee without creating a notification", async () => {
    const lead = await Lead.create({
      organization: organizationId,
      name: "Remove Assignee Lead",
      createdBy: updaterId,
      assignedTo: oldAssigneeId,
    });

    const updatedLead = await updateLead({
      organizationId,
      userId: updaterId,
      leadId: lead._id,
      data: {
        assignedTo: null,
      },
    });

    const notificationCount = await Notification.countDocuments({
      type: "lead_assigned",
    });

    expect(updatedLead.assignedTo).toBeNull();
    expect(notificationCount).toBe(0);
  });

  // 5. Updating a nonexistent lead should fail.
  it("should throw an error when the lead does not exist", async () => {
    await expect(
      updateLead({
        organizationId,
        userId: updaterId,
        leadId: new mongoose.Types.ObjectId(),
        data: {
          name: "Updated Lead",
        },
      })
    ).rejects.toThrow("Lead not found");

    const notificationCount = await Notification.countDocuments();

    expect(notificationCount).toBe(0);
  });

  // 6. A transaction failure should roll back the lead and notification.
  it("should roll back the notification when the transaction fails", async () => {
    await Membership.create({
      user: newAssigneeId,
      organization: organizationId,
      role: "salesperson",
      status: "active",
    });

    const lead = await Lead.create({
      organization: organizationId,
      name: "Transaction Failure Lead",
      createdBy: updaterId,
      assignedTo: oldAssigneeId,
    });

    const originalSave = Notification.prototype.save;

    vi.spyOn(Notification.prototype, "save").mockImplementation(
      async function (options) {
        await originalSave.call(this, options);

        throw new Error("Simulated notification failure");
      }
    );

    await expect(
      updateLead({
        organizationId,
        userId: updaterId,
        leadId: lead._id,
        data: {
          assignedTo: newAssigneeId,
        },
      })
    ).rejects.toThrow("Simulated notification failure");

    const savedLead = await Lead.findById(lead._id);

    const notificationCount = await Notification.countDocuments({
      recipient: newAssigneeId,
      type: "lead_assigned",
    });

    expect(savedLead.assignedTo.toString()).toBe(
      oldAssigneeId.toString()
    );

    expect(notificationCount).toBe(0);
  });
});
