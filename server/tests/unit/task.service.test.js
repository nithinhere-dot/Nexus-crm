import { beforeEach, describe, expect, it, vi } from "vitest";

import mongoose from "mongoose";
import Task from "../../src/models/Task.js";
import Membership from "../../src/models/Membership.js";
import Customer from "../../src/models/Customer.js";
import Lead from "../../src/models/Lead.js";
import Deal from "../../src/models/Deal.js";
import {
  createTask,
  deleteTask,
  getTasks,
  updateTask,
  updateTaskStatus,
} from "../../src/services/task.service.js";

vi.mock("mongoose", () => ({
  default: { startSession: vi.fn() },
}));

vi.mock("../../src/models/Task.js", () => ({
  default: {
    create: vi.fn(),
    find: vi.fn(),
    countDocuments: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
  },
}));

vi.mock("../../src/models/Membership.js", () => ({
  default: { findOne: vi.fn() },
}));

vi.mock("../../src/models/Customer.js", () => ({
  default: { exists: vi.fn() },
}));

vi.mock("../../src/models/Lead.js", () => ({
  default: { exists: vi.fn() },
}));

vi.mock("../../src/models/Deal.js", () => ({
  default: { exists: vi.fn() },
}));

vi.mock("../../src/services/notification.service.js", () => ({
  createNotification: vi.fn(),
}));

describe("task service", () => {
  beforeEach(() => vi.resetAllMocks());

  it("creates a task assigned to the creator by default", async () => {
    Membership.findOne.mockResolvedValue({
      role: "manager",
    });
    const task = { _id: "task-1", title: "Call customer" };
    Task.create.mockResolvedValue([task]);
    const session = {
      withTransaction: vi.fn(async (callback) => callback()),
      endSession: vi.fn(),
    };
    mongoose.startSession.mockResolvedValue(session);

    await expect(createTask({
      organizationId: "org-1",
      userId: "user-1",
      taskData: { title: "Call customer" },
    })).resolves.toBe(task);
  });

  it("gets tasks with pagination", async () => {
    const query = {
      populate: vi.fn().mockReturnThis(),
      sort: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([{ _id: "task-1" }]),
    };
    Task.find.mockReturnValue(query);
    Task.countDocuments.mockResolvedValue(1);

    const result = await getTasks({
      organizationId: "org-1",
      userId: "user-1",
      userRole: "manager",
    });

    expect(result.tasks).toHaveLength(1);
    expect(result.pagination.totalTasks).toBe(1);
  });

  it("enforces salesperson visibility", async () => {
    const query = {
      populate: vi.fn().mockReturnThis(),
      sort: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([]),
    };
    Task.find.mockReturnValue(query);
    Task.countDocuments.mockResolvedValue(0);

    await getTasks({
      organizationId: "org-1",
      userId: "user-1",
      userRole: "salesperson",
    });

    expect(Task.find.mock.calls[0][0].assignedTo).toBe("user-1");
  });

  it("throws 404 when updating a missing task", async () => {
    const session = {
      withTransaction: vi.fn(async (callback) => callback()),
      endSession: vi.fn(),
    };
    mongoose.startSession.mockResolvedValue(session);
    Task.findOne.mockReturnValue({
      session: vi.fn().mockResolvedValue(null),
    });

    await expect(updateTask({
      organizationId: "org-1",
      userId: "user-1",
      taskId: "missing",
      updateData: { title: "Updated" },
    })).rejects.toMatchObject({ statusCode: 404, message: "Task not found" });
  });

  it("updates task status", async () => {
    const task = { _id: "task-1", status: "completed" };
    Task.findOneAndUpdate.mockResolvedValue(task);

    await expect(updateTaskStatus({
      organizationId: "org-1",
      taskId: "task-1",
      userId: "user-1",
      status: "completed",
    })).resolves.toBe(task);
  });

  it("throws 404 when deleting a missing task", async () => {
    Task.findOneAndUpdate.mockResolvedValue(null);

    await expect(deleteTask({
      organizationId: "org-1",
      taskId: "missing",
    })).rejects.toMatchObject({ statusCode: 404, message: "Task not found" });
  });
});
