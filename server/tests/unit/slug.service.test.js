import { beforeEach, describe, expect, it, vi } from "vitest";

import Organization from "../../src/models/Organization.js";
import {
  generateSlug,
  generateUniqueSlug,
} from "../../src/services/slug.service.js";

vi.mock("../../src/models/Organization.js", () => ({
  default: { exists: vi.fn() },
}));

describe("slug service", () => {
  beforeEach(() => vi.resetAllMocks());

  it("generates a normalized slug", () => {
    expect(generateSlug("  Crème & CRM  ")).toBe("creme-crm");
  });

  it("returns an available base slug", async () => {
    Organization.exists.mockResolvedValue(null);

    await expect(generateUniqueSlug("Acme CRM")).resolves.toBe("acme-crm");
  });

  it("adds an increment to a duplicate slug", async () => {
    Organization.exists
      .mockResolvedValueOnce({ _id: "org-1" })
      .mockResolvedValueOnce(null);

    await expect(generateUniqueSlug("Acme CRM")).resolves.toBe("acme-crm-2");
  });

  it("rejects a name that cannot generate a slug", async () => {
    await expect(generateUniqueSlug("---")).rejects.toMatchObject({
      statusCode: 400,
      message: "Organization name cannot generate a valid slug",
    });
  });
});
