
import mongoose from "mongoose";

import Membership from "../models/Membership.js";

const authorizeOrganization = async (req, res, next) => {
  const { organizationId } = req.params;


  // Validate the organization ID before querying MongoDB.
  if (!mongoose.isValidObjectId(organizationId)) {
    return res.status(400).json({
      status: "error",
      message: "Invalid organization ID",
    });
  }
  
  // Check whether the authenticated user has an active membership.
  const membership = await Membership.findOne({
    user: req.user.id,
    organization: organizationId,
    status: "active",
  }).populate({
    path: "organization",
    match: { isActive: true },
    select: "name slug createdAt createdBy",
  });

  // Do not reveal whether an inaccessible organization exists.
  if (!membership || !membership.organization) {
    return res.status(404).json({
      status: "error",
      message: "Organization not found",
    });
  }

  // Make the authorized organization and membership
  // available to subsequent middleware and controllers.
  req.organization = membership.organization;
  req.membership = membership;

  next();
};

export default authorizeOrganization;
