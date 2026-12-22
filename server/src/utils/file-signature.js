import { fileTypeFromBuffer } from "file-type";
import JSZip from "jszip";

const OLE_SIGNATURE = Buffer.from([
  0xd0, 0xcf, 0x11, 0xe0,
  0xa1, 0xb1, 0x1a, 0xe1,
]);

const validateTextFile = (buffer) => {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);

    // Reject binary control characters, except common whitespace.
    return buffer.length > 0 &&
      !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(text);
  } catch {
    return false;
  }
};

const validateOfficeDocument = async (buffer, expectedMimeType) => {
  try {
    const zip = await JSZip.loadAsync(buffer);

    if (expectedMimeType.includes("wordprocessingml")) {
      return Boolean(zip.file("word/document.xml"));
    }

    if (expectedMimeType.includes("spreadsheetml")) {
      return Boolean(zip.file("xl/workbook.xml"));
    }

    return false;
  } catch {
    return false;
  }
};

export const validateFileSignature = async ({
  buffer,
  expectedMimeType,
}) => {
  let isValid = false;

  if (expectedMimeType === "text/plain") {
    isValid = validateTextFile(buffer);
  } else if (
    expectedMimeType === "application/msword" ||
    expectedMimeType === "application/vnd.ms-excel"
  ) {
    isValid = buffer.subarray(0, 8).equals(OLE_SIGNATURE);
  } else if (
    expectedMimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    expectedMimeType ===
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  ) {
    isValid = await validateOfficeDocument(buffer, expectedMimeType);
  } else {
    const detectedFile = await fileTypeFromBuffer(buffer);

    isValid = detectedFile?.mime === expectedMimeType;
  }

  if (!isValid) {
    const error = new Error(
      "File content does not match the declared file type"
    );
    error.statusCode = 400;
    throw error;
  }

  return true;
};