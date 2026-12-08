import { createCustomer } from "../services/customer.service.js";

export const create = async (req, res) => {
  const customer = await createCustomer({
    customerData: req.body,
    organizationId: req.organization._id,
    userId: req.user.id,
  });

  res.status(201).json({
    status: "success",
    message: "Customer created successfully",
    data: {
      customer,
    },
  });
};
