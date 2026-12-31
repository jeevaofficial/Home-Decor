const { prisma } = require("../config/prisma");
const { publicCache } = require("../utils/simpleCache");
const { isValidUuid, toNumber } = require("../utils/serializers");
const {
  calculateOfferDiscount,
  serializeOffer,
} = require("../services/offerService");

const OFFER_INCLUDE = {
  categories: { select: { id: true, name: true, slug: true } },
  products: { select: { id: true, name: true, sku: true } },
};

const ALLOWED_STATUSES = ["Draft", "Active", "Inactive", "Expired"];
const ALLOWED_DISCOUNT_TYPES = ["PERCENTAGE", "FIXED"];

const validateOfferPayload = (body) => {
  const errors = [];
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title) errors.push("Offer title is required.");

  const discountType = body.discountType || "PERCENTAGE";
  if (!ALLOWED_DISCOUNT_TYPES.includes(discountType)) {
    errors.push("Discount type must be PERCENTAGE or FIXED.");
  }

  const discountValue = Number(body.discountValue);
  if (Number.isNaN(discountValue) || discountValue <= 0) {
    errors.push("Discount value must be greater than zero.");
  } else if (discountType === "PERCENTAGE" && discountValue > 100) {
    errors.push("Percentage discount cannot exceed 100%.");
  }

  const minOrderAmount =
    body.minOrderAmount === "" || body.minOrderAmount === null || body.minOrderAmount === undefined
      ? null
      : Number(body.minOrderAmount);
  if (minOrderAmount !== null && (Number.isNaN(minOrderAmount) || minOrderAmount < 0)) {
    errors.push("Minimum order amount must be zero or a positive number.");
  }

  const maxDiscountAmount =
    body.maxDiscountAmount === "" ||
    body.maxDiscountAmount === null ||
    body.maxDiscountAmount === undefined
      ? null
      : Number(body.maxDiscountAmount);
  if (
    maxDiscountAmount !== null &&
    (Number.isNaN(maxDiscountAmount) || maxDiscountAmount <= 0)
  ) {
    errors.push("Maximum discount amount must be greater than zero.");
  }

  const startDate = new Date(body.startDate);
  const endDate = new Date(body.endDate);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    errors.push("Valid start date and expiry date are required.");
  } else if (endDate <= startDate) {
    errors.push("Expiry date must be after the start date.");
  }

  const status = body.status || "Draft";
  if (!ALLOWED_STATUSES.includes(status)) {
    errors.push(`Status must be one of: ${ALLOWED_STATUSES.join(", ")}.`);
  }

  const categoryIds = Array.isArray(body.categoryIds)
    ? Array.from(new Set(body.categoryIds.filter(isValidUuid)))
    : [];
  const productIds = Array.isArray(body.productIds)
    ? Array.from(new Set(body.productIds.filter(isValidUuid)))
    : [];

  return {
    errors,
    data: {
      title,
      description: typeof body.description === "string" ? body.description.trim() : "",
      bannerImage: typeof body.bannerImage === "string" ? body.bannerImage.trim() : "",
      discountType,
      discountValue,
      minOrderAmount,
      maxDiscountAmount,
      startDate,
      endDate,
      status: endDate < new Date() ? "Expired" : status,
      showOnHomepage: body.showOnHomepage !== false && body.showOnHomepage !== "false",
      terms: typeof body.terms === "string" ? body.terms.trim() : "",
      categoryIds,
      productIds,
    },
  };
};

// @desc    Get publicly eligible active offers (auto-excludes not-started & expired)
// @route   GET /api/offers/active
// @access  Public
const getActiveOffers = async (req, res, next) => {
  try {
    const homepageOnly = req.query.homepage === "true";
    const cacheKey = homepageOnly ? "offers:active:homepage" : "offers:active:all";
    const cached = publicCache.get(cacheKey);
    if (cached) {
      res.setHeader("X-Cache", "HIT");
      res.setHeader("Cache-Control", "public, max-age=30");
      return res.json(cached);
    }

    const now = new Date();
    const offers = await prisma.offer.findMany({
      where: {
        status: "Active",
        startDate: { lte: now },
        endDate: { gte: now },
        ...(homepageOnly ? { showOnHomepage: true } : {}),
      },
      include: OFFER_INCLUDE,
      orderBy: [{ endDate: "asc" }, { createdAt: "desc" }],
    });

    const serialized = offers.map((o) => serializeOffer(o, now));
    publicCache.set(cacheKey, serialized, 30000);
    res.setHeader("X-Cache", "MISS");
    res.setHeader("Cache-Control", "public, max-age=30");
    return res.json(serialized);
  } catch (error) {
    next(error);
  }
};

// @desc    Validate an offer against real DB product prices & quantities
// @route   POST /api/offers/validate
// @access  Public
const validateOffer = async (req, res, next) => {
  try {
    const { offerId, items } = req.body;
    if (!isValidUuid(offerId)) {
      return res.status(400).json({ message: "Invalid offer ID" });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Cart items are required" });
    }

    const offer = await prisma.offer.findUnique({
      where: { id: offerId },
      include: OFFER_INCLUDE,
    });
    if (!offer) {
      return res.status(404).json({ message: "Offer not found" });
    }

    const requestedIds = items
      .map((i) => i?.productId)
      .filter(isValidUuid);
    const dbProducts = await prisma.product.findMany({
      where: { id: { in: requestedIds }, status: "Active" },
      select: { id: true, categoryId: true, price: true, discount: true },
    });
    const productMap = new Map(dbProducts.map((p) => [p.id, p]));

    const pricedItems = [];
    for (const reqItem of items) {
      const p = productMap.get(reqItem?.productId);
      const qty = Math.floor(Number(reqItem?.quantity) || 0);
      if (!p || qty < 1) continue;
      const basePrice = toNumber(p.price);
      if (basePrice <= 0) continue;
      const prodDisc = toNumber(p.discount);
      const unitPrice = basePrice * (1 - prodDisc / 100);
      pricedItems.push({
        productId: p.id,
        categoryId: p.categoryId,
        unitPrice,
        quantity: qty,
      });
    }

    const result = calculateOfferDiscount({ offer, items: pricedItems });
    const subtotal = Number(
      pricedItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0).toFixed(2)
    );

    return res.json({
      ...result,
      subtotal,
      offer: serializeOffer(offer),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all offers (Admin)
// @route   GET /api/offers
// @access  Private/Admin
const getAllOffers = async (req, res, next) => {
  try {
    const offers = await prisma.offer.findMany({
      include: OFFER_INCLUDE,
      orderBy: { createdAt: "desc" },
    });
    const now = new Date();
    return res.json(offers.map((o) => serializeOffer(o, now)));
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new offer (Admin)
// @route   POST /api/offers
// @access  Private/Admin
const createOffer = async (req, res, next) => {
  try {
    const { errors, data } = validateOfferPayload(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ message: errors[0], errors });
    }

    const offer = await prisma.offer.create({
      data: {
        title: data.title,
        description: data.description,
        bannerImage: data.bannerImage,
        discountType: data.discountType,
        discountValue: data.discountValue,
        minOrderAmount: data.minOrderAmount,
        maxDiscountAmount: data.maxDiscountAmount,
        startDate: data.startDate,
        endDate: data.endDate,
        status: data.status,
        showOnHomepage: data.showOnHomepage,
        terms: data.terms,
        categories: {
          connect: data.categoryIds.map((id) => ({ id })),
        },
        products: {
          connect: data.productIds.map((id) => ({ id })),
        },
      },
      include: OFFER_INCLUDE,
    });

    publicCache.clearByPrefix("offers:");
    return res.status(201).json(serializeOffer(offer));
  } catch (error) {
    next(error);
  }
};

// @desc    Update an existing offer (Admin)
// @route   PUT /api/offers/:id
// @access  Private/Admin
const updateOffer = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidUuid(id)) {
      return res.status(400).json({ message: "Invalid offer ID" });
    }

    const existing = await prisma.offer.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      return res.status(404).json({ message: "Offer not found" });
    }

    const { errors, data } = validateOfferPayload(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ message: errors[0], errors });
    }

    const updated = await prisma.offer.update({
      where: { id },
      data: {
        title: data.title,
        description: data.description,
        bannerImage: data.bannerImage,
        discountType: data.discountType,
        discountValue: data.discountValue,
        minOrderAmount: data.minOrderAmount,
        maxDiscountAmount: data.maxDiscountAmount,
        startDate: data.startDate,
        endDate: data.endDate,
        status: data.status,
        showOnHomepage: data.showOnHomepage,
        terms: data.terms,
        categories: {
          set: data.categoryIds.map((catId) => ({ id: catId })),
        },
        products: {
          set: data.productIds.map((prodId) => ({ id: prodId })),
        },
      },
      include: OFFER_INCLUDE,
    });

    publicCache.clearByPrefix("offers:");
    return res.json(serializeOffer(updated));
  } catch (error) {
    next(error);
  }
};

// @desc    Quickly activate or deactivate an offer (Admin)
// @route   PUT /api/offers/:id/toggle
// @access  Private/Admin
const toggleOfferStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidUuid(id)) {
      return res.status(400).json({ message: "Invalid offer ID" });
    }

    const offer = await prisma.offer.findUnique({ where: { id } });
    if (!offer) {
      return res.status(404).json({ message: "Offer not found" });
    }

    const nextStatus = offer.status === "Active" ? "Inactive" : "Active";
    if (nextStatus === "Active" && new Date() > new Date(offer.endDate)) {
      return res.status(400).json({
        message: "Cannot activate an expired offer. Extend the expiry date first.",
      });
    }

    const updated = await prisma.offer.update({
      where: { id },
      data: { status: nextStatus },
      include: OFFER_INCLUDE,
    });

    publicCache.clearByPrefix("offers:");
    return res.json(serializeOffer(updated));
  } catch (error) {
    next(error);
  }
};

// @desc    Delete an offer (Admin)
// @route   DELETE /api/offers/:id
// @access  Private/Admin
const deleteOffer = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidUuid(id)) {
      return res.status(400).json({ message: "Invalid offer ID" });
    }

    const existing = await prisma.offer.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      return res.status(404).json({ message: "Offer not found" });
    }

    await prisma.offer.delete({ where: { id } });
    publicCache.clearByPrefix("offers:");
    return res.json({ message: "Offer deleted successfully" });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getActiveOffers,
  validateOffer,
  getAllOffers,
  createOffer,
  updateOffer,
  toggleOfferStatus,
  deleteOffer,
};
