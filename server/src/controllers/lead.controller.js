
import {
  createLead,
  getLeads,
  updateLead,
  deleteLead,
  convertLead,
} from "../services/lead.service.js";

// Create a new lead.
export const createLeadController = async (req, res) => {
  const lead = await createLead({
    organizationId: req.organization._id,
    userId: req.user.id,
    data: req.body,
  });

  return res.status(201).json({
    status: "success",
    message: "Lead created successfully",
    data: {
      lead,
    },
  });
};

// Retrieve leads with filtering, searching, sorting and pagination.
export const getLeadsController = async (req, res) => {
  const {
    page,
    limit,
    search,
    sortBy,
    sortOrder,
    status,
    source,
    assignedTo,
    createdBy,
    createdAfter,
    createdBefore,
  } = req.validatedQuery;

  const result = await getLeads({
    organizationId: req.organization._id,
    page,
    limit,
    search,
    sortBy,
    sortOrder,
    filters: {
      status,
      source,
      assignedTo,
      createdBy,
      createdAfter,
      createdBefore,
    },
  });

  return res.status(200).json({
    status: "success",
    message: "Leads retrieved successfully",
    results: result.leads.length,
    data: {
      leads: result.leads,
      pagination: result.pagination,
    },
  });
};



export const updateLeadController = async (req, res) => {
  const lead = await updateLead({
    organizationId: req.organization._id,
    userId: req.user.id,
    leadId: req.params.leadId,
    data: req.body,
  });

  return res.status(200).json({
    status: "success",
    message: "Lead updated successfully",
    data: {
      lead,
    },
  });
};

export const deleteLeadController = async (req, res) => {
  await deleteLead({
    organizationId: req.organization._id,
    leadId: req.params.leadId,
  });

  return res.status(200).json({
    status: "success",
    message: "Lead deleted successfully",
  });
};


export const convertLeadController = async (req, res) => {
  const result = await convertLead({
    organizationId: req.organization._id,
    leadId: req.params.leadId,
    userId: req.user.id,
  });

  return res.status(200).json({
    status: "success",
    message: "Lead converted to customer successfully",
    data: {
      lead: result.lead,
      customer: result.customer,
    },
  });
};