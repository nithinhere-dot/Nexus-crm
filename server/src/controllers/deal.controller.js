
import {
  createDeal,
  getDeals,
  updateDeal,
  deleteDeal,
} from "../services/deal.service.js";

// Create a new Deal.
export const createDealController = async (req, res, next) => {
  try {
    const deal = await createDeal({
      organizationId: req.organization._id,
      userId: req.user.id,
      data: req.body,
    });

    return res.status(201).json({
      status: "success",
      message: "Deal created successfully",
      data: {
        deal,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Retrieve Deals with pagination, search, sorting, and filters.
export const getDealsController = async (req, res, next) => {
  try {
    const {
      page,
      limit,
      search,
      sortBy,
      sortOrder,
      stage,
      customer,
      assignedTo,
      minValue,
      maxValue,
    } = req.validatedQuery;

    const result = await getDeals({
      organizationId: req.organization._id,
      page,
      limit,
      search,
      sortBy,
      sortOrder,
      filters: {
        stage,
        customer,
        assignedTo,
        minValue,
        maxValue,
      },
    });

    return res.status(200).json({
      status: "success",
      message: "Deals retrieved successfully",
      results: result.deals.length,
      data: {
        deals: result.deals,
        pagination: result.pagination,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Update an existing Deal.
export const updateDealController = async (req, res, next) => {
  try {
    const deal = await updateDeal({
      organizationId: req.organization._id,
      userId: req.user.id,
      dealId: req.params.dealId,
      data: req.body,
    });

    return res.status(200).json({
      status: "success",
      message: "Deal updated successfully",
      data: {
        deal,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Soft-delete a Deal.
export const deleteDealController = async (req, res, next) => {
  try {
    await deleteDeal({
      organizationId: req.organization._id,
      dealId: req.params.dealId,
    });

    return res.status(200).json({
      status: "success",
      message: "Deal deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};
