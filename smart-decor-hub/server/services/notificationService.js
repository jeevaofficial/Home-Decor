const { prisma } = require("../config/prisma");

const createNotificationSafe = async (txOrClient, data) => {
  const client = txOrClient || prisma;
  if (!client?.notification?.upsert) return null;

  return client.notification.upsert({
    where: { dedupeKey: data.dedupeKey },
    update: {},
    create: {
      type: data.type,
      title: data.title,
      message: data.message,
      orderId: data.orderId || null,
      quoteId: data.quoteId || null,
      dedupeKey: data.dedupeKey,
      metadata: data.metadata || undefined,
      isRead: false,
    },
  });
};

const notifyNewOrder = async (tx, { order, customerName, amount, paymentStatus }) => {
  const shortId = String(order.id).slice(-8).toUpperCase();
  return createNotificationSafe(tx, {
    type: "NEW_ORDER",
    title: "New Order Received",
    message: `Order #${shortId} from ${customerName} for Rs. ${Number(amount).toLocaleString("en-IN")} (Payment: ${paymentStatus})`,
    orderId: order.id,
    dedupeKey: `order_created_${order.id}`,
    metadata: {
      orderId: order.id,
      shortOrderId: shortId,
      customerName,
      amount: Number(amount),
      paymentStatus,
      orderDate: order.createdAt || new Date().toISOString(),
    },
  });
};

const notifyPaymentCaptured = async (tx, { order, payment }) => {
  const shortId = String(order.id).slice(-8).toUpperCase();
  const customerName = order.shippingAddress?.name || "Customer";
  const amount = Number(
    typeof payment.amount?.toNumber === "function"
      ? payment.amount.toNumber()
      : payment.amount ?? order.totalAmount ?? 0
  );

  return createNotificationSafe(tx, {
    type: "PAYMENT_CAPTURED",
    title: "Payment Confirmed",
    message: `Payment received for Order #${shortId} from ${customerName} — Rs. ${amount.toLocaleString("en-IN")} (Paid)`,
    orderId: order.id,
    dedupeKey: `payment_captured_${payment.id}`,
    metadata: {
      orderId: order.id,
      shortOrderId: shortId,
      customerName,
      amount,
      paymentStatus: "Paid",
      razorpayPaymentId: payment.razorpayPaymentId || null,
      orderDate: order.createdAt || new Date().toISOString(),
    },
  });
};

const notifyPaymentFailed = async (tx, { order, payment }) => {
  const shortId = String(order.id).slice(-8).toUpperCase();
  const customerName = order.shippingAddress?.name || "Customer";
  const amount = Number(
    typeof payment.amount?.toNumber === "function"
      ? payment.amount.toNumber()
      : payment.amount ?? order.totalAmount ?? 0
  );

  return createNotificationSafe(tx, {
    type: "PAYMENT_FAILED",
    title: "Payment Failed",
    message: `Payment failed for Order #${shortId} (${customerName}) — Rs. ${amount.toLocaleString("en-IN")}`,
    orderId: order.id,
    dedupeKey: `payment_failed_${payment.id}`,
    metadata: {
      orderId: order.id,
      shortOrderId: shortId,
      customerName,
      amount,
      paymentStatus: "Failed",
      orderDate: order.createdAt || new Date().toISOString(),
    },
  });
};

const notifyNewQuote = async (tx, quote) => {
  const dimensions =
    quote.width || quote.height
      ? ` (${quote.width || "?"} × ${quote.height || "?"})`
      : "";
  return createNotificationSafe(tx, {
    type: "NEW_QUOTE",
    title: "New Custom Quote Request",
    message: `${quote.customerName} requested a quote for ${quote.product}${dimensions}`,
    quoteId: quote.id,
    dedupeKey: `quote_created_${quote.id}`,
    metadata: {
      quoteId: quote.id,
      customerName: quote.customerName,
      product: quote.product,
      width: quote.width || "",
      height: quote.height || "",
    },
  });
};

module.exports = {
  createNotificationSafe,
  notifyNewOrder,
  notifyPaymentCaptured,
  notifyPaymentFailed,
  notifyNewQuote,
};
