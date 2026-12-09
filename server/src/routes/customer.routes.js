
import { Router } from "express";

import authenticate from "../middleware/auth.middleware.js";
import authorizeOrganization from "../middleware/organization.middleware.js";
import requirePermission from "../middleware/permission.middleware.js";
import validate from "../middleware/validate.middleware.js";
import customerQuerySchema from "../validators/customer-query.validator.js";


import { 
    createCustomerSchema,
    updateCustomerSchema,
 } from "../validators/customer.validator.js";
import { 
    create,
    getAll,
    update,
    remove,

} from "../controllers/customer.controller.js";


const router = Router();

router.post(
  "/:organizationId",
  authenticate,
  authorizeOrganization,
  requirePermission("customers:create"),
  validate(createCustomerSchema),
  create
);

router.get(
  "/:organizationId",
  authenticate,
  authorizeOrganization,
  requirePermission("customers:read"),
  validate(customerQuerySchema, "query"),
  getAll
);


router.patch(
  "/:organizationId/:customerId",
  authenticate,
  authorizeOrganization,
  requirePermission("customers:update"),
  validate(updateCustomerSchema),
  update
);

router.delete(
  "/:organizationId/:customerId",
  authenticate,
  authorizeOrganization,
  requirePermission("customers:delete"),
  remove
);


export default router;
