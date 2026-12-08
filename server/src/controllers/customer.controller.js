import { createCustomer,
        getCustomers,
        updateCustomer,
        deleteCustomer,
 } from "../services/customer.service.js";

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




export const getAll = async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);

  const requestedLimit = Number.parseInt(req.query.limit, 10) || 10;
  const limit = Math.min(100, Math.max(1, requestedLimit));

  const search = req.query.search?.trim() || "";

  const sortBy = req.query.sortBy || "createdAt";
  const sortOrder = req.query.sortOrder || "desc";

  const status = req.query.status || "";

  const result = await getCustomers(
    req.organization._id,
    page,
    limit,
    search,
    sortBy,
    sortOrder,
    status
  );

  res.status(200).json({
    status: "success",
    message: "Customers retrieved successfully",
    results: result.customers.length,
    data: result,
  });
};



export const update = async (req, res) => {
  const customer = await updateCustomer({
    customerId: req.params.customerId,
    organizationId: req.organization._id,
    updateData: req.body,
  });

  res.status(200).json({
    status: "success",
    message: "Customer updated successfully",
    data: {
      customer,
    },
  });
};


export const remove = async (req, res) => {
  await deleteCustomer({
    customerId: req.params.customerId,
    organizationId: req.organization._id,
  });

  res.status(200).json({
    status: "success",
    message: "Customer deleted successfully",
  });
};
