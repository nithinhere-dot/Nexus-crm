import Organization from "../models/Organization.js";

export const generateSlug = (name) => {
  return name
    .toLowerCase()
    .trim()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
};

export const generateUniqueSlug = async (name) => {
  const baseSlug = generateSlug(name);

  if (!baseSlug) {
    const error = new Error("Organization name cannot generate a valid slug");
    error.statusCode = 400;
    throw error;
  }

  let candidate = baseSlug;
  let counter = 2;

  while (await Organization.exists({ slug: candidate })) {
    candidate = `${baseSlug}-${counter}`;
    counter++;
  }

  return candidate;
};