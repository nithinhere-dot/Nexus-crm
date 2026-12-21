
import {
  initiateUpload,
  completeUpload,
} from "../services/file.service.js";

export const initiateFileUpload = async (req, res, next) => {
  try {
    const result = await initiateUpload({
      fileData: req.body,
      organizationId: req.organization._id,
      userId: req.user.id,
    });

    res.status(201).json({
      success: true,
      message: "Upload initialized successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const completeFileUpload = async (req, res, next) => {
  try {
    const result = await completeUpload({
      fileId: req.body.fileId,
      organizationId: req.organization._id,
      userId: req.user.id,
    });

    res.status(200).json({
      success: true,
      message: "File uploaded successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
