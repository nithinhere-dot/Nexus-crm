import { describe, expect, it } from "vitest";
import JSZip from "jszip";

import { validateFileSignature } from "../../src/utils/file-signature.js";

const OLE_SIGNATURE = Buffer.from([
  0xd0, 0xcf, 0x11, 0xe0,
  0xa1, 0xb1, 0x1a, 0xe1,
]);

const createZipBuffer = async (filePath) => {
  const zip = new JSZip();
  zip.file(filePath, "<document />");
  return zip.generateAsync({ type: "nodebuffer" });
};

const validFileCases = [
  ["image/jpeg", () => Buffer.from([0xff, 0xd8, 0xff, 0xd9])],
  [
    "image/png",
    () => Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/cXcAAAAASUVORK5CYII=",
      "base64"
    ),
  ],
  ["image/webp", () => Buffer.from("RIFF\x00\x00\x00\x00WEBP")],
  ["application/pdf", () => Buffer.from("%PDF-1.7\n")],
  ["text/plain", () => Buffer.from("Valid UTF-8 text\n", "utf8")],
  ["application/msword", () => OLE_SIGNATURE],
  [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    () => createZipBuffer("word/document.xml"),
  ],
  ["application/vnd.ms-excel", () => OLE_SIGNATURE],
  [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    () => createZipBuffer("xl/workbook.xml"),
  ],
];

const supportedMimeTypes = validFileCases.map(([mimeType]) => mimeType);

describe("validateFileSignature", () => {
  it.each(validFileCases)("accepts a valid %s file", async (expectedMimeType, createBuffer) => {
    await expect(validateFileSignature({
      buffer: await createBuffer(),
      expectedMimeType,
    })).resolves.toBe(true);
  });

  it("rejects a JPEG that claims to be a PDF", async () => {
    await expect(validateFileSignature({
      buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
      expectedMimeType: "application/pdf",
    })).rejects.toMatchObject({
      statusCode: 400,
      message: "File content does not match the declared file type",
    });
  });

  it("rejects an executable renamed as an image", async () => {
    await expect(validateFileSignature({
      buffer: Buffer.from([
        0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01, 0x01, 0x00,
      ]),
      expectedMimeType: "image/png",
    })).rejects.toMatchObject({ statusCode: 400 });
  });

  it("rejects invalid ZIP content claiming to be a DOCX", async () => {
    await expect(validateFileSignature({
      buffer: Buffer.from("not a ZIP archive"),
      expectedMimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    })).rejects.toMatchObject({ statusCode: 400 });
  });

  it("rejects invalid UTF-8 claiming to be plain text", async () => {
    await expect(validateFileSignature({
      buffer: Buffer.from([0xc3, 0x28]),
      expectedMimeType: "text/plain",
    })).rejects.toMatchObject({ statusCode: 400 });
  });

  it.each(supportedMimeTypes)("rejects an empty %s file", async (expectedMimeType) => {
    await expect(validateFileSignature({
      buffer: Buffer.alloc(0),
      expectedMimeType,
    })).rejects.toMatchObject({ statusCode: 400 });
  });
});
