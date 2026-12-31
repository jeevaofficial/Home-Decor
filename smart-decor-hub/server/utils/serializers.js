const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isValidUuid = (value) =>
  typeof value === "string" && UUID_REGEX.test(value.trim());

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

const serializeUser = (user) => {
  if (!user) return null;
  return {
    _id: user.id,
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
};

const serializeUserSummary = (user) => {
  if (!user) return null;
  return {
    _id: user.id,
    id: user.id,
    name: user.name,
    email: user.email,
  };
};

const serializeCategory = (category) => {
  if (!category) return null;
  return {
    _id: category.id,
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description ?? "",
    image: category.image ?? "",
    ...(category._count ? { productCount: category._count.products ?? 0 } : {}),
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  };
};

const serializeProduct = (product) => {
  if (!product) return null;
  const categoryName =
    product.category && typeof product.category === "object"
      ? product.category.name
      : product.category || "";
  const categorySlug =
    product.category && typeof product.category === "object"
      ? product.category.slug
      : undefined;

  return {
    _id: product.id,
    id: product.id,
    name: product.name,
    category: categoryName,
    categoryId: product.categoryId,
    ...(categorySlug !== undefined ? { categorySlug } : {}),
    price: toNumber(product.price),
    description: product.description,
    image: product.image ?? "",
    images: Array.isArray(product.images) ? product.images : [],
    brand: product.brand ?? "BEST HOME DECORS",
    features: Array.isArray(product.features) ? product.features : [],
    specifications:
      product.specifications && typeof product.specifications === "object"
        ? product.specifications
        : {},
    discount: toNumber(product.discount),
    sku: product.sku,
    stock: product.stock ?? 0,
    isFeatured: Boolean(product.isFeatured),
    status: product.status,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
};

const serializeCart = (cart) => {
  if (!cart) return null;
  const items = Array.isArray(cart.items)
    ? cart.items
        .filter((item) => item && item.product)
        .map((item) => ({
          _id: item.id,
          id: item.id,
          product: serializeProduct(item.product),
          quantity: item.quantity,
        }))
    : [];

  return {
    _id: cart.id,
    id: cart.id,
    user: cart.userId,
    userId: cart.userId,
    items,
    createdAt: cart.createdAt,
    updatedAt: cart.updatedAt,
  };
};

const serializeOrderItem = (item) => ({
  _id: item.id,
  id: item.id,
  product: item.productId,
  productId: item.productId,
  name: item.name,
  quantity: item.quantity,
  price: toNumber(item.price),
});

const serializePayment = (payment) => {
  if (!payment) return null;
  return {
    _id: payment.id,
    id: payment.id,
    user:
      payment.user && typeof payment.user === "object"
        ? serializeUserSummary(payment.user)
        : payment.userId,
    userId: payment.userId,
    razorpayOrderId: payment.razorpayOrderId,
    razorpayPaymentId: payment.razorpayPaymentId ?? null,
    razorpaySignature: payment.razorpaySignature ?? null,
    amount: toNumber(payment.amount),
    currency: payment.currency ?? "INR",
    status: payment.status,
    items: Array.isArray(payment.items) ? payment.items : [],
    couponUsed: payment.couponUsed ?? "",
    shippingAddress: payment.shippingAddress ?? null,
    refundId: payment.refundId ?? null,
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt,
  };
};

const serializeOrder = (order) => {
  if (!order) return null;
  const userField =
    order.user && typeof order.user === "object"
      ? serializeUserSummary(order.user)
      : order.userId;

  const paymentField =
    order.payment && typeof order.payment === "object"
      ? {
          _id: order.payment.id,
          id: order.payment.id,
          razorpayOrderId: order.payment.razorpayOrderId,
          razorpayPaymentId: order.payment.razorpayPaymentId ?? null,
          status: order.payment.status,
          amount: toNumber(order.payment.amount),
          currency: order.payment.currency ?? "INR",
          refundId: order.payment.refundId ?? null,
        }
      : order.paymentId ?? null;

  return {
    _id: order.id,
    id: order.id,
    user: userField,
    userId: order.userId,
    payment: paymentField,
    paymentId: order.paymentId ?? null,
    items: Array.isArray(order.items)
      ? order.items.map(serializeOrderItem)
      : [],
    totalAmount: toNumber(order.totalAmount),
    shippingAddress: order.shippingAddress || {},
    status: order.status,
    carrier: order.carrier ?? "",
    trackingNumber: order.trackingNumber ?? "",
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
};

const serializeInquiry = (inquiry) => {
  if (!inquiry) return null;
  return {
    _id: inquiry.id,
    id: inquiry.id,
    name: inquiry.name,
    phone: inquiry.phone,
    email: inquiry.email ?? "",
    product: inquiry.product,
    message: inquiry.message,
    status: inquiry.status,
    createdAt: inquiry.createdAt,
    updatedAt: inquiry.updatedAt,
  };
};

const serializeQuote = (quote) => {
  if (!quote) return null;
  return {
    _id: quote.id,
    id: quote.id,
    customerName: quote.customerName,
    phone: quote.phone,
    email: quote.email ?? "",
    product: quote.product,
    width: quote.width ?? "",
    height: quote.height ?? "",
    notes: quote.notes ?? "",
    amount: toNumber(quote.amount),
    status: quote.status,
    createdAt: quote.createdAt,
    updatedAt: quote.updatedAt,
  };
};

const formatPaymentStatusDisplay = (status) => {
  if (status === "Captured") return "Paid";
  return status || "Pending";
};

const serializeNotification = (notification) => {
  if (!notification) return null;
  const rawPaymentStatus =
    notification.order?.payment?.status || notification.metadata?.paymentStatus || null;
  return {
    _id: notification.id,
    id: notification.id,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    orderId: notification.orderId ?? null,
    quoteId: notification.quoteId ?? null,
    isRead: Boolean(notification.isRead),
    metadata: notification.metadata || {},
    orderStatus: notification.order?.status ?? null,
    paymentStatus: rawPaymentStatus ? formatPaymentStatusDisplay(rawPaymentStatus) : null,
    amount:
      notification.order?.totalAmount !== undefined
        ? toNumber(notification.order.totalAmount)
        : notification.metadata?.amount ?? null,
    createdAt: notification.createdAt,
  };
};

module.exports = {
  isValidUuid,
  toNumber,
  serializeUser,
  serializeUserSummary,
  serializeCategory,
  serializeProduct,
  serializeCart,
  serializeOrderItem,
  serializeOrder,
  serializePayment,
  serializeInquiry,
  serializeQuote,
  serializeNotification,
  formatPaymentStatusDisplay,
};
