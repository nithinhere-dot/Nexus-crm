import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

import app from "../../src/app.js";
import File from "../../src/models/File.js";
import {
  generateDownloadUrl,
  generateUploadUrl,
  getObjectBuffer,
  getObjectMetadata,
} from "../../src/services/storage.service.js";

vi.mock("../../src/services/storage.service.js", () => ({
  generateUploadUrl: vi.fn(),
  generateDownloadUrl: vi.fn(),
  getObjectBuffer: vi.fn(),
  getObjectMetadata: vi.fn(),
  deleteObject: vi.fn(),
}));

describe("file routes", () => {
  const agent = request.agent(app);
  let organizationId;

  beforeEach(async () => {
    getObjectBuffer.mockResolvedValue(Buffer.from("%PDF-1.7\n"));

    await agent.post("/api/v1/auth/register").send({
      name: "File Route Tester",
      email: "file-route-tester@example.com",
      password: "FileRouteTest@123",
    }).expect(201);

    await agent.post("/api/v1/auth/login").send({
      email: "file-route-tester@example.com",
      password: "FileRouteTest@123",
    }).expect(200);

    const response = await agent.post("/api/v1/organizations").send({
      name: "File Route Test Org",
    }).expect(201);

    organizationId = response.body.data.organization.id;
  });

  it("requires authentication", async () => {
    await request(app)
      .post(`/api/v1/files/${organizationId}/initiate`)
      .send({
        originalName: "invoice.pdf",
        mimeType: "application/pdf",
        size: 100,
      })
      .expect(401);
  });

  it("initiates an upload and rejects invalid upload input", async () => {
    generateUploadUrl.mockResolvedValue("https://storage.example/upload");

    const response = await agent
      .post(`/api/v1/files/${organizationId}/initiate`)
      .send({
        originalName: "invoice.pdf",
        mimeType: "application/pdf",
        size: 100,
      })
      .expect(201);

    expect(response.body).toMatchObject({
      success: true,
      message: "Upload initialized successfully",
      data: {
        uploadUrl: "https://storage.example/upload",
        expiresIn: 300,
      },
    });
    expect(response.body.data.fileId).toBeDefined();

    await agent
      .post(`/api/v1/files/${organizationId}/initiate`)
      .send({
        originalName: "script.exe",
        mimeType: "application/x-msdownload",
        size: 100,
      })
      .expect(400);
  });

  it("completes an upload and rejects invalid completion input", async () => {
    generateUploadUrl.mockResolvedValue("https://storage.example/upload");
    const initiateResponse = await agent
      .post(`/api/v1/files/${organizationId}/initiate`)
      .send({
        originalName: "invoice.pdf",
        mimeType: "application/pdf",
        size: 100,
      })
      .expect(201);
    const fileId = initiateResponse.body.data.fileId;

    getObjectMetadata.mockResolvedValue({
      size: 100,
      mimeType: "application/pdf",
    });

    const completeResponse = await agent
      .post(`/api/v1/files/${organizationId}/complete`)
      .send({ fileId })
      .expect(200);

    expect(completeResponse.body).toMatchObject({
      success: true,
      message: "File uploaded successfully",
      data: { status: "ready" },
    });

    await agent
      .post(`/api/v1/files/${organizationId}/complete`)
      .send({ fileId: "invalid-id" })
      .expect(400);
  });

  it("lists completed files and validates query parameters", async () => {
    generateUploadUrl.mockResolvedValue("https://storage.example/upload");
    const initiateResponse = await agent
      .post(`/api/v1/files/${organizationId}/initiate`)
      .send({
        originalName: "invoice.pdf",
        mimeType: "application/pdf",
        size: 100,
      })
      .expect(201);
    const fileId = initiateResponse.body.data.fileId;

    getObjectMetadata.mockResolvedValue({
      size: 100,
      mimeType: "application/pdf",
    });
    await agent
      .post(`/api/v1/files/${organizationId}/complete`)
      .send({ fileId })
      .expect(200);

    const response = await agent
      .get(`/api/v1/files/${organizationId}?page=1&limit=5`)
      .expect(200);

    expect(response.body.data.files).toHaveLength(1);
    expect(response.body.data.files[0]).toMatchObject({
      originalName: "invoice.pdf",
      status: "ready",
    });
    expect(response.body.data.pagination).toMatchObject({
      currentPage: 1,
      limit: 5,
      totalFiles: 1,
    });

    await agent
      .get(`/api/v1/files/${organizationId}?relatedModel=Customer`)
      .expect(400);
  });

  it("rejects unknown organizations", async () => {
    await agent
      .get("/api/v1/files/507f1f77bcf86cd799439011")
      .expect(404);
  });

  it("marks upload as ready in persistent storage on completion", async () => {
    generateUploadUrl.mockResolvedValue("https://storage.example/upload");
    const initiateResponse = await agent
      .post(`/api/v1/files/${organizationId}/initiate`)
      .send({
        originalName: "persistent.pdf",
        mimeType: "application/pdf",
        size: 100,
      })
      .expect(201);
    const fileId = initiateResponse.body.data.fileId;
    getObjectMetadata.mockResolvedValue({
      size: 100,
      mimeType: "application/pdf",
    });

    await agent
      .post(`/api/v1/files/${organizationId}/complete`)
      .send({ fileId })
      .expect(200);

    const savedFile = await File.findById(fileId).lean();
    expect(savedFile.status).toBe("ready");
    expect(savedFile.uploadExpiresAt).toBeNull();
  });

  it("returns a download URL for a ready file", async () => {
    generateUploadUrl.mockResolvedValue("https://storage.example/upload");
    const initiateResponse = await agent
      .post(`/api/v1/files/${organizationId}/initiate`)
      .send({
        originalName: "download.pdf",
        mimeType: "application/pdf",
        size: 100,
      })
      .expect(201);
    const fileId = initiateResponse.body.data.fileId;

    getObjectMetadata.mockResolvedValue({
      size: 100,
      mimeType: "application/pdf",
    });
    await agent
      .post(`/api/v1/files/${organizationId}/complete`)
      .send({ fileId })
      .expect(200);

    generateDownloadUrl.mockResolvedValue("https://storage.example/download");
    await agent
      .get(`/api/v1/files/${organizationId}/${fileId}/download`)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          success: true,
          downloadUrl: "https://storage.example/download",
          expiresIn: 300,
        });
      });

    expect(generateDownloadUrl).toHaveBeenCalledWith({
      storageKey: expect.stringContaining(organizationId),
    });
  });

  it("returns 404 when requesting a file that is not available", async () => {
    await agent
      .get(`/api/v1/files/${organizationId}/507f1f77bcf86cd799439011/download`)
      .expect(404)
      .expect(({ body }) => {
        expect(body.message).toBe("File not found");
      });
  });
});
