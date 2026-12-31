const toNumber = (value, fallback = 0) => {
  if (value === null || value === undefined) return fallback;
  if (typeof value === "number") return Number.isFinite(value) ? value : fallback;
  if (typeof value === "object" && typeof value.toNumber === "function") {
    const n = value.toNumber();
    return Number.isFinite(n) ? n : fallback;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const computeEffectiveStatus = (offer, now = new Date()) => {
  if (!offer) return "Inactive";
  const end = new Date(offer.endDate);
  if (Number.isFinite(end.getTime()) && now > end) {
    return "Expired";
  }
  return offer.status;
};

const isOfferCurrentlyEligible = (offer, now = new Date()) => {
  if (!offer) return false;
  const start = new Date(offer.startDate);
  const end = new Date(offer.endDate);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) {
    return false;
  }
  return offer.status === "Active" && start <= now && end >= now;
};

/**
 * Calculates server-side offer discount against real database product items.
 * Each item must have: { productId, categoryId, unitPrice, quantity }
 * Never trusts client-provided prices or discount values.
 */
const calculateOfferDiscount = ({ offer, items, now = new Date() }) => {
  if (!offer) {
    return { eligible: false, discount: 0, eligibleSubtotal: 0, reason: "Offer not found." };
  }

  if (now > new Date(offer.endDate)) {
    return { eligible: false, discount: 0, eligibleSubtotal: 0, reason: "This offer has expired." };
  }

  if (offer.status !== "Active") {
    return { eligible: false, discount: 0, eligibleSubtotal: 0, reason: "This offer is not currently active." };
  }

  if (now < new Date(offer.startDate)) {
    return { eligible: false, discount: 0, eligibleSubtotal: 0, reason: "This offer has not started yet." };
  }

  const categoryIds = new Set(
    (offer.categories || []).map((c) => (typeof c === "string" ? c : c.id))
  );
  const productIds = new Set(
    (offer.products || []).map((p) => (typeof p === "string" ? p : p.id))
  );
  const appliesToAll = categoryIds.size === 0 && productIds.size === 0;

  let eligibleSubtotal = 0;
  for (const item of items || []) {
    const qty = Number(item.quantity) || 0;
    const price = toNumber(item.unitPrice);
    if (qty <= 0 || price <= 0) continue;

    const matchesProduct = productIds.has(item.productId);
    const matchesCategory = categoryIds.has(item.categoryId);
    if (appliesToAll || matchesProduct || matchesCategory) {
      eligibleSubtotal += price * qty;
    }
  }

  eligibleSubtotal = Number(eligibleSubtotal.toFixed(2));
  if (eligibleSubtotal <= 0) {
    return {
      eligible: false,
      discount: 0,
      eligibleSubtotal: 0,
      reason: "No items in your cart are eligible for this offer.",
    };
  }

  const minOrder =
    offer.minOrderAmount !== null && offer.minOrderAmount !== undefined
      ? toNumber(offer.minOrderAmount)
      : 0;
  if (minOrder > 0 && eligibleSubtotal < minOrder) {
    return {
      eligible: false,
      discount: 0,
      eligibleSubtotal,
      reason: `Minimum eligible order amount is Rs. ${minOrder.toLocaleString("en-IN")}.`,
    };
  }

  const discountValue = toNumber(offer.discountValue);
  let discount = 0;
  if (offer.discountType === "PERCENTAGE") {
    const pct = Math.min(Math.max(discountValue, 0), 100);
    discount = eligibleSubtotal * (pct / 100);
  } else {
    discount = Math.max(discountValue, 0);
  }

  const maxCap =
    offer.maxDiscountAmount !== null && offer.maxDiscountAmount !== undefined
      ? toNumber(offer.maxDiscountAmount)
      : null;
  if (maxCap !== null && maxCap > 0) {
    discount = Math.min(discount, maxCap);
  }

  discount = Number(Math.min(discount, eligibleSubtotal).toFixed(2));
  return {
    eligible: discount > 0,
    discount,
    eligibleSubtotal,
    reason: null,
  };
};

const serializeOffer = (offer, now = new Date()) => {
  if (!offer) return null;
  const effectiveStatus = computeEffectiveStatus(offer, now);
  return {
    _id: offer.id,
    id: offer.id,
    title: offer.title,
    description: offer.description ?? "",
    bannerImage: offer.bannerImage ?? "",
    discountType: offer.discountType,
    discountValue: toNumber(offer.discountValue),
    minOrderAmount:
      offer.minOrderAmount !== null && offer.minOrderAmount !== undefined
        ? toNumber(offer.minOrderAmount)
        : null,
    maxDiscountAmount:
      offer.maxDiscountAmount !== null && offer.maxDiscountAmount !== undefined
        ? toNumber(offer.maxDiscountAmount)
        : null,
    startDate: offer.startDate,
    endDate: offer.endDate,
    status: effectiveStatus,
    storedStatus: offer.status,
    isEligibleNow: isOfferCurrentlyEligible(offer, now),
    showOnHomepage: Boolean(offer.showOnHomepage),
    terms: offer.terms ?? "",
    categories: Array.isArray(offer.categories)
      ? offer.categories.map((c) => ({
          _id: c.id,
          id: c.id,
          name: c.name,
          slug: c.slug,
        }))
      : [],
    products: Array.isArray(offer.products)
      ? offer.products.map((p) => ({
          _id: p.id,
          id: p.id,
          name: p.name,
          sku: p.sku,
        }))
      : [],
    createdAt: offer.createdAt,
    updatedAt: offer.updatedAt,
  };
};

module.exports = {
  computeEffectiveStatus,
  isOfferCurrentlyEligible,
  calculateOfferDiscount,
  serializeOffer,
};
