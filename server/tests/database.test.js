
import { describe, it, expect } from "vitest";
import mongoose from "mongoose";

describe("MongoDB test database", () => {
  it("should connect successfully", async () => {
    expect(mongoose.connection.readyState).toBe(1);

    const result = await mongoose.connection.db.admin().ping();

    expect(result.ok).toBe(1);
  });
});
