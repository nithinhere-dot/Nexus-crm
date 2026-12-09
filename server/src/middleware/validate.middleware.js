
const validate = (schema, source = "body") => {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      return res.status(400).json({
        status: "error",
        message: "Validation failed",
        errors: result.error.flatten().fieldErrors,
      });
    }

    req[source] = result.data;

    next();
  };
};

export default validate;
