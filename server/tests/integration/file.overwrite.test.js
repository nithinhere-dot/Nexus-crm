import request from "supertest";
import { describe, expect, it } from "vitest";

import app from "../../src/app.js";
import File from "../../src/models/File.js";
import {
  deleteObject,
  getObjectBuffer,
} from "../../src/services/storage.service.js";

const s3IntegrationIt =
  process.env.RUN_S3_INTEGRATION_TESTS === "true" ? it : it.skip;

describe("presigned upload overwrite protection", () => {
  s3IntegrationIt("rejects overwrites and requires the signed conditional header", async () => {
    const agent = request.agent(app);
    await agent.post("/api/v1/auth/register").send({
      name: "Conditional Upload Tester",
      email: "conditional-upload-tester@example.com",
      password: "ConditionalUploadTest@123",
    }).expect(201);

    await agent.post("/api/v1/auth/login").send({
      email: "conditional-upload-tester@example.com",
      password: "ConditionalUploadTest@123",
    }).expect(200);

    const organizationResponse = await agent
      .post("/api/v1/organizations")
      .send({ name: "Conditional Upload Test Org" })
      .expect(201);
    const organizationId = organizationResponse.body.data.organization.id;
    const firstBody = Buffer.from("%PDF-1.7\nfirst upload\n");
    const secondBody = Buffer.from("%PDF-1.7\nsecond upload\n");

    const initiateResponse = await agent
      .post(`/api/v1/files/${organizationId}/initiate`)
      .send({
        originalName: "conditional.pdf",
        mimeType: "application/pdf",
        size: firstBody.length,
      })
      .expect(201);

    const { fileId, uploadUrl } = initiateResponse.body.data;
    const file = await File.findById(fileId).lean();

    try {
      const requiredHeaders = {
        "Content-Type": "application/pdf",
        "If-None-Match": "*",
      };

      const firstUpload = await fetch(uploadUrl, {
        method: "PUT",
        headers: requiredHeaders,
        body: firstBody,
      });
      expect(firstUpload.status).toBe(200);

      const missingConditionalHeader = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/pdf" },
        body: secondBody,
      });
      expect([400, 403]).toContain(missingConditionalHeader.status);
      expect(await missingConditionalHeader.text())
        .toMatch(/not signed|SignatureDoesNotMatch|InvalidRequest/i);

      const overwriteAttempt = await fetch(uploadUrl, {
        method: "PUT",
        headers: requiredHeaders,
        body: secondBody,
      });
      expect([409, 412]).toContain(overwriteAttempt.status);

      await expect(getObjectBuffer({ storageKey: file.storageKey }))
        .resolves.toEqual(firstBody);
    } finally {
      await deleteObject({ storageKey: file.storageKey });
    }
  });
});
