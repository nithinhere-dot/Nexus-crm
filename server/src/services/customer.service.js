
import Customer from "../models/Customer.js";

export const createCustomer = async ({
  customerData,
  organizationId,
  userId,
}) => {
  const customer = await Customer.create({
    ...customerData,
    organization: organizationId,
    createdBy: userId,
  });

  return customer;
};




export const getCustomers = async (organizationId, page = 1, limit = 10) => {
  const skip = (page - 1) * limit;

  const [customers, totalCustomers] = await Promise.all([
    Customer.find({
      organization: organizationId,
      isDeleted: { $ne: true },
    })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),

    Customer.countDocuments({
      organization: organizationId,
      isDeleted: { $ne: true },
    }),
  ]);

  return {
    customers,
    pagination: {
      currentPage: page,
      limit,
      totalCustomers,
      totalPages: Math.ceil(totalCustomers / limit),
      hasNextPage: page < Math.ceil(totalCustomers / limit),
      hasPreviousPage: page > 1,
    },
  };
};



export const updateCustomer = async ({
  customerId,
  organizationId,
  updateData,
}) => {
  const customer = await Customer.findOneAndUpdate(
    {
    _id: customerId,
    organization: organizationId,
    isDeleted: { $ne: true },
    },
    {
      $set: updateData,
    },
    {
      new: true,
      runValidators: true,
    }
  );

  if (!customer) {
    const error = new Error("Customer not found");
    error.statusCode = 404;
    throw error;
  }

  return customer;
};



export const deleteCustomer = async ({ customerId, organizationId }) => {
  const customer = await Customer.findOneAndUpdate(
    {
      _id: customerId,
      organization: organizationId,
      isDeleted: { $ne: true },
    },
    {
      $set: {
        isDeleted: true,
      },
    },
    {
      new: true,
    }
  );

  if (!customer) {
    const error = new Error("Customer not found");
    error.statusCode = 404;
    throw error;
  }

  return customer;
};
