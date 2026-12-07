
import { createOrganization } from "../services/organization.service.js";

export const create = async (req, res) => {
  const organization = await createOrganization({
    name: req.body.name,
    userId: req.user.id,
  });

  res.status(201).json({
    status: "success",
    message: "Organization created successfully",
    data: {
      organization,
    },
  });
};
