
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
