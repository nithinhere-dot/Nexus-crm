import mongoose from "mongoose";

const validateObjectId = (paramName) => {
  return (req, res, next) => {
    const id = req.params[paramName];

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        status: "error",
        message: `Invalid ${paramName}`,
      });
    }

    next();
  };
};

export default validateObjectId;
