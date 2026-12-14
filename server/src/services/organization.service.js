
import mongoose from "mongoose";

import Organization from "../models/Organization.js";
import Membership from "../models/Membership.js";
import User from "../models/user.js";
import { generateUniqueSlug } from "./slug.service.js";

const MAX_ATTEMPTS = 3;

const isSlugDuplicateError = (error) => {
  return (
    error.code === 11000 &&
    (error.keyPattern?.slug || error.keyValue?.slug)
  );
};

export const createOrganization = async ({ name, userId }) => {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    // Find an available slug before starting the transaction.
    const slug = await generateUniqueSlug(name);

    const session = await mongoose.startSession();

    try {
      let createdOrganization;

      await session.withTransaction(async () => {
        const [organization] = await Organization.create(
          [
            {
              name,
              slug,
              createdBy: userId,
            },
          ],
          { session }
        );

        await Membership.create(
          [
            {
              user: userId,
              organization: organization._id,
              role: "owner",
              status: "active",
            },
          ],
          { session }
        );

        createdOrganization = organization;
      });

      return {
        id: createdOrganization._id,
        name: createdOrganization.name,
        slug: createdOrganization.slug,
        createdBy: createdOrganization.createdBy,
        createdAt: createdOrganization.createdAt,
      };
    } catch (error) {
      // Retry only when the slug conflicts with another organization.
      if (!isSlugDuplicateError(error)) {
        throw error;
      }

      if (attempt === MAX_ATTEMPTS) {
        const retryError = new Error(
          "Unable to generate a unique organization slug. Please try again."
        );

        retryError.statusCode = 503;
        throw retryError;
      }
    } finally {
      await session.endSession();
    }
  }
};

export const getUserOrganizations = async (userId) => {
  const memberships = await Membership.find({
    user: userId,
    status: "active",
  }).populate({
    path: "organization",
    match: { isActive: true },
    select: "name slug createdAt",
  });

  return memberships
    .filter((membership) => membership.organization)
    .map((membership) => ({
      id: membership.organization._id,
      name: membership.organization.name,
      slug: membership.organization.slug,
      role: membership.role,
      joinedAt: membership.createdAt,
    }));
};

export const getOrganizationById = async (organizationId, userId) => {
  const membership = await Membership.findOne({
    organization: organizationId,
    user: userId,
    status: "active",
  }).populate({
    path: "organization",
    match: { isActive: true },
    select: "name slug createdBy isActive createdAt updatedAt",
  });

  if (!membership || !membership.organization) {
    const error = new Error("Organization not found");
    error.statusCode = 404;
    throw error;
  }

  const organization = membership.organization;

  return {
    id: organization._id,
    name: organization.name,
    slug: organization.slug,
    createdBy: organization.createdBy,
    isActive: organization.isActive,
    role: membership.role,
    createdAt: organization.createdAt,
    updatedAt: organization.updatedAt,
  };
};

export const getOrganizationMembers = async (organizationId) => {
  const members = await Membership.find({
    organization: organizationId,
    status: "active",
  })
    .populate({
      path: "user",
      select: "name email isActive",
    })
    .sort({ createdAt: 1 });

  return members
    .filter((membership) => membership.user && membership.user.isActive)
    .map((membership) => ({
      userId: membership.user._id,
      name: membership.user.name,
      email: membership.user.email,
      role: membership.role,
    }));
};

export const addMember = async ({
  organizationId,
  email,
  role,
}) => {
  const user = await User.findOne({
    email: email.toLowerCase(),
    isActive: true,
  });

  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  const existingMembership = await Membership.findOne({
    organization: organizationId,
    user: user._id,
  });

  if (existingMembership) {
    const error = new Error(
      "User is already a member of this organization"
    );
    error.statusCode = 409;
    throw error;
  }

  const membership = await Membership.create({
    organization: organizationId,
    user: user._id,
    role,
    status: "active",
  });

  return membership;
};

export const updateMemberRole = async ({
  organizationId,
  memberId,
  userId,
  role,
}) => {
  const membership = await Membership.findOne({
    organization: organizationId,
    user: memberId,
    status: "active",
  }).populate({
    path: "user",
    match: { isActive: true },
    select: "_id",
  });

  if (!membership || !membership.user) {
    const error = new Error("Member not found");
    error.statusCode = 404;
    throw error;
  }

  if (membership.user._id.toString() === userId.toString()) {
    const error = new Error("You cannot change your own role");
    error.statusCode = 403;
    throw error;
  }

  if (membership.role === "owner") {
    const error = new Error("Organization owner role cannot be changed");
    error.statusCode = 403;
    throw error;
  }

  membership.role = role;

  await membership.save();

  return membership;
};

export const removeMember = async ({
  organizationId,
  memberId,
  userId,
}) => {
  const membership = await Membership.findOne({
    organization: organizationId,
    user: memberId,
    status: "active",
  }).populate({
    path: "user",
    match: { isActive: true },
    select: "_id",
  });

  if (!membership || !membership.user) {
    const error = new Error("Member not found");
    error.statusCode = 404;
    throw error;
  }

  if (membership.user._id.toString() === userId.toString()) {
    const error = new Error("You cannot remove yourself");
    error.statusCode = 403;
    throw error;
  }

  if (membership.role === "owner") {
    const error = new Error(
      "Organization owner cannot be removed"
    );
    error.statusCode = 403;
    throw error;
  }

  membership.status = "removed";

  await membership.save();

  return membership;
};