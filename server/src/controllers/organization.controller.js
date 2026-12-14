
import { createOrganization,
        getUserOrganizations,
        getOrganizationById,
        getOrganizationMembers,
        addMember as addMemberService,
        updateMemberRole as updateMemberRoleService,
        removeMember as removeMemberService,
 } from "../services/organization.service.js";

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

export const getMyOrganizations = async (req, res) => {
  const organizations = await getUserOrganizations(req.user.id);

  res.status(200).json({
    status: "success",
    message: "Organizations retrieved successfully",
    data: {
      organizations,
    },
  });
};

export const getOrganization = async (req, res) => {
  const organization = await getOrganizationById(
    req.params.organizationId,
    req.user.id
  );

  res.status(200).json({
    status: "success",
    message: "Organization retrieved successfully",
    data: {
      organization,
    },
  });
};

export const getDetails = async (req, res) => {
  res.status(200).json({
    status: "success",
    message: "Organization retrieved successfully",
    data: {
      organization: {
        id: req.organization._id,
        name: req.organization.name,
        slug: req.organization.slug,
        createdBy: req.organization.createdBy,
        createdAt: req.organization.createdAt,
      },
      membership: {
        role: req.membership.role,
        status: req.membership.status,
      },
    },
  });
};

export const getAllMembers = async (req, res) => {
  const members = await getOrganizationMembers(req.organization._id);

  res.status(200).json({
    status: "success",
    results: members.length,
    data: {
      members,
    },
  });
};

export const addMember = async (req, res) => {
  const membership = await addMemberService({
    organizationId: req.organization._id,
    email: req.body.email,
    role: req.body.role,
  });

  res.status(201).json({
    status: "success",
    message: "Member added successfully",
    data: {
      membership,
    },
  });
};

export const updateMemberRole = async (req, res) => {
  const membership = await updateMemberRoleService({
    organizationId: req.organization._id,
    memberId: req.params.memberId,
    userId: req.user.id,
    role: req.body.role,
  });

  res.status(200).json({
    status: "success",
    message: "Member role updated successfully",
    data: {
      membership,
    },
  });
};


export const removeMember = async (req, res) => {
  const membership = await removeMemberService({
    organizationId: req.organization._id,
    memberId: req.params.memberId,
    userId: req.user.id,
  });

  res.status(200).json({
    status: "success",
    message: "Member removed successfully",
    data: {
      membership,
    },
  });
};