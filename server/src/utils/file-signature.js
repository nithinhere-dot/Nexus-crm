import { fileTypeFromBuffer } from "file-type";

const allowedMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

export const validateFileSignature = async ({ buffer, expectedMimeType }) => {
  const detectedFile = await fileTypeFromBuffer(buffer);

  if (!detectedFile) {
    const error = new Error("Unable to identify file content");
    error.statusCode = 400;
    throw error;
  }

  if (!allowedMimeTypes.has(expectedMimeType)) {
    const error = new Error("Unsupported file type");
    error.statusCode = 400;
    throw error;
  }

  if (detectedFile.mime !== expectedMimeType) {
    const error = new Error("File content does not match the declared file type");
    error.statusCode = 400;
    throw error;
  }

  return true;
};