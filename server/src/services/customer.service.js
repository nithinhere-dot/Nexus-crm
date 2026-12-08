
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



export const getCustomers = async (organizationId) => {
  const customers = await Customer.find({
    organization: organizationId,
  }).sort({ createdAt: -1 });

  return customers;
};
