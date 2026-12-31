const Razorpay = require("razorpay");
const crypto = require("crypto");
const { prisma } = require("../config/prisma");
const { sendOrderConfirmation } = require("../services/mailService");
const {
  settleCapturedPayment,
  markPaymentFailed,
} = require("../services/paymentSettlement");
const { notifyNewOrder } = require("../services/notificationService");
const { calculateOfferDiscount } = require("../services/offerService");
const {
  isValidUuid,
  serializeOrder,
  serializePayment,
  toNumber,
} = require("../utils/serializers");

let razorpayClient = null;
let razorpayClientKeyId = null;

const isPlaceholderValue = (val) => {
  if (!val || typeof val !== "string") return true;
  const trimmed = val.trim();
  if (!trimmed) return true;
  return /placeholder|replace[_-]?me|your[_-]?key/i.test(trimmed);
};

const getRazorpayConfig = () => {
  const keyId = (process.env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();

  if (isPlaceholderValue(keyId) || isPlaceholderValue(keySecret)) {
    return { configured: false, keyId: null, keySecret: null, mode: null };
  }

  const validPrefix = keyId.startsWith("rzp_test_") || keyId.startsWith("rzp_live_");
  if (!validPrefix) {
    return { configured: false, keyId: null, keySecret: null, mode: null };
  }

  return {
    configured: true,
    keyId,
    keySecret,
    mode: keyId.startsWith("rzp_live_") ? "live" : "test",
  };
};

const getRazorpayClient = () => {
  const config = getRazorpayConfig();
  if (!config.configured) {
    const err = new Error(
      "Razorpay is not configured on the server. Add valid RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET test keys to server/.env and restart the server."
    );
    err.statusCode = 503;
    throw err;
  }

  // Re-initialize automatically if the env key ID changes
  if (!razorpayClient || razorpayClientKeyId !== config.keyId) {
    razorpayClient = new Razorpay({
      key_id: config.keyId,
      key_secret: config.keySecret,
    });
    razorpayClientKeyId = config.keyId;
  }

  return { client: razorpayClient, config };
};

// Public endpoint returning safe Razorpay checkout configuration (never exposes secrets)
const getPaymentConfig = (req, res) => {
  const config = getRazorpayConfig();
  return res.json({
    configured: config.configured,
    keyId: config.configured ? config.keyId : null,
    mode: config.mode,
    currency: "INR",
  });
};

const signaturesMatch = (expected, provided) => {
  if (typeof provided !== "string" || !/^[a-f\d]{64}$/i.test(provided)) {
    return false;
  }

  const expectedBuffer = Buffer.from(expected, "hex");
  const providedBuffer = Buffer.from(provided, "hex");
  return (
    expectedBuffer.length === providedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, providedBuffer)
  );
};

// Create Razorpay Order & Pending Order atomically (idempotent against duplicate clicks)
const createOrder = async (req, res, next) => {
  try {
    const { couponCode, offerId, shippingAddress } = req.body;

    if (
      !shippingAddress ||
      !shippingAddress.name ||
      !shippingAddress.phone ||
      !shippingAddress.address ||
      !shippingAddress.city ||
      !shippingAddress.pincode
    ) {
      return res
        .status(400)
        .json({ message: "Complete shipping details are required" });
    }

    const cart = await prisma.cart.findUnique({
      where: { userId: req.user.id },
      include: {
        items: {
          include: { product: true },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      return res.status(400).json({ message: "Your cart is empty" });
    }

    // Calculate Grand Total securely server-side from database product prices
    let subtotal = 0;
    const itemsSnapshot = [];

    for (const item of cart.items) {
      if (!item.product || item.product.status !== "Active") continue;
      if (toNumber(item.product.price) <= 0) {
        return res.status(400).json({
          message: `${item.product.name} requires a confirmed custom quote before online payment.`,
        });
      }
      if (item.product.stock <= 0) {
        return res.status(400).json({
          message: `${item.product.name} is currently out of stock`,
        });
      }
      if (item.quantity > item.product.stock) {
        return res.status(400).json({
          message: `Insufficient stock for ${item.product.name} (${item.product.stock} available)`,
        });
      }
      const discount = toNumber(item.product.discount);
      const unitPrice = toNumber(item.product.price) * (1 - discount / 100);
      subtotal += unitPrice * item.quantity;
      itemsSnapshot.push({
        productId: item.product.id,
        product: item.product.id,
        name: item.product.name,
        quantity: item.quantity,
        price: Number(unitPrice.toFixed(2)),
      });
    }

    if (itemsSnapshot.length === 0) {
      return res.status(400).json({ message: "No valid products in cart" });
    }

    const gst = subtotal * 0.18; // 18% GST
    const deliveryCharge = subtotal > 0 && subtotal < 5000 ? 200 : 0; // Free above Rs. 5000

    // No discount stacking: apply EITHER a validated Offer OR a Coupon code (never both)
    let promoDiscount = 0;
    let appliedPromotion = "";

    if (offerId) {
      if (!isValidUuid(offerId)) {
        return res.status(400).json({ message: "Invalid offer ID" });
      }
      const offer = await prisma.offer.findUnique({
        where: { id: offerId },
        include: {
          categories: { select: { id: true } },
          products: { select: { id: true } },
        },
      });
      if (!offer) {
        return res.status(400).json({ message: "Selected offer does not exist." });
      }

      const offerItems = cart.items
        .filter((item) => item.product && item.product.status === "Active" && toNumber(item.product.price) > 0)
        .map((item) => {
          const disc = toNumber(item.product.discount);
          return {
            productId: item.product.id,
            categoryId: item.product.categoryId,
            unitPrice: toNumber(item.product.price) * (1 - disc / 100),
            quantity: item.quantity,
          };
        });

      const check = calculateOfferDiscount({ offer, items: offerItems });
      if (!check.eligible) {
        return res.status(400).json({ message: check.reason || "Offer is not eligible for your cart." });
      }

      promoDiscount = check.discount;
      appliedPromotion = `OFFER:${offer.title}`;
    } else if (couponCode) {
      const formatted = String(couponCode).trim().toUpperCase();
      if (formatted === "DECOR10") {
        promoDiscount = subtotal * 0.1;
        appliedPromotion = formatted;
      } else if (formatted === "FESTIVE20") {
        promoDiscount = subtotal * 0.2;
        appliedPromotion = formatted;
      }
    }

    const grandTotal = Math.round(subtotal + gst + deliveryCharge - promoDiscount);
    if (grandTotal <= 0) {
      return res.status(400).json({ message: "Invalid order amount" });
    }

    const cleanAddress = {
      name: String(shippingAddress.name).trim(),
      phone: String(shippingAddress.phone).trim(),
      email: shippingAddress.email ? String(shippingAddress.email).trim() : req.user.email || "",
      address: String(shippingAddress.address).trim(),
      city: String(shippingAddress.city).trim(),
      district: shippingAddress.district ? String(shippingAddress.district).trim() : "",
      state: shippingAddress.state ? String(shippingAddress.state).trim() : "Tamil Nadu",
      pincode: String(shippingAddress.pincode).trim(),
      notes: shippingAddress.notes ? String(shippingAddress.notes).trim() : "",
    };

    // Validate Razorpay configuration BEFORE creating any DB order/payment records
    const { client: rzpClient, config: rzpConfig } = getRazorpayClient();

    // Guard against rapid duplicate clicks creating multiple identical Pending orders
    const recentWindow = new Date(Date.now() - 2 * 60 * 1000);
    const existingPending = await prisma.order.findFirst({
      where: {
        userId: req.user.id,
        status: "Pending",
        totalAmount: grandTotal,
        createdAt: { gte: recentWindow },
        payment: { status: "Pending" },
      },
      include: { payment: true, items: true },
      orderBy: { createdAt: "desc" },
    });

    if (existingPending && existingPending.payment) {
      const sameItemSet =
        existingPending.items.length === itemsSnapshot.length &&
        itemsSnapshot.every((snap) =>
          existingPending.items.some(
            (ex) =>
              ex.productId === snap.productId &&
              ex.quantity === snap.quantity &&
              Math.abs(toNumber(ex.price) - snap.price) < 0.01
          )
        );
      if (sameItemSet) {
        return res.status(200).json({
          orderId: existingPending.payment.razorpayOrderId,
          amount: Math.round(toNumber(existingPending.payment.amount) * 100),
          currency: existingPending.payment.currency || "INR",
          keyId: rzpConfig.keyId,
          mode: rzpConfig.mode,
          paymentId: existingPending.payment.id,
          dbOrderId: existingPending.id,
          breakdown: {
            subtotal: Number(subtotal.toFixed(2)),
            gst: Number(gst.toFixed(2)),
            deliveryCharge,
            discount: Number(promoDiscount.toFixed(2)),
            grandTotal,
          },
          reused: true,
        });
      }
    }

    // Create Order in Razorpay
    const rzpOrder = await rzpClient.orders.create({
      amount: grandTotal * 100, // in paisa
      currency: "INR",
      receipt: `receipt_order_${Date.now()}`,
    });

    // Atomically create Payment, Order, OrderItems, and Admin Notification
    const { payment, order } = await prisma.$transaction(async (tx) => {
      const createdPayment = await tx.payment.create({
        data: {
          userId: req.user.id,
          razorpayOrderId: rzpOrder.id,
          amount: grandTotal,
          currency: "INR",
          status: "Pending",
          items: itemsSnapshot,
          couponUsed: appliedPromotion,
          shippingAddress: cleanAddress,
        },
      });

      const createdOrder = await tx.order.create({
        data: {
          userId: req.user.id,
          paymentId: createdPayment.id,
          totalAmount: grandTotal,
          shippingAddress: cleanAddress,
          status: "Pending",
          items: {
            create: itemsSnapshot.map((item) => ({
              productId: item.productId,
              name: item.name,
              quantity: item.quantity,
              price: item.price,
            })),
          },
        },
        include: { items: true },
      });

      await notifyNewOrder(tx, {
        order: createdOrder,
        customerName: cleanAddress.name,
        amount: grandTotal,
        paymentStatus: "Pending",
      });

      return { payment: createdPayment, order: createdOrder };
    });

    return res.status(201).json({
      orderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      keyId: rzpConfig.keyId,
      mode: rzpConfig.mode,
      paymentId: payment.id,
      dbOrderId: order.id,
      breakdown: {
        subtotal: Number(subtotal.toFixed(2)),
        gst: Number(gst.toFixed(2)),
        deliveryCharge,
        discount: Number(promoDiscount.toFixed(2)),
        grandTotal,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Retry payment safely for an existing Pending/Failed order without duplicating order records
const retryOrderPayment = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    if (!isValidUuid(orderId)) {
      return res.status(400).json({ message: "Invalid order ID" });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { payment: true },
    });

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    if (String(order.userId) !== String(req.user.id)) {
      return res.status(403).json({ message: "Not authorized to pay for this order" });
    }

    if (order.payment?.status === "Captured") {
      return res.status(400).json({ message: "This order has already been paid." });
    }

    // Validate Razorpay configuration before reusing/creating gateway order
    const { client: rzpClient, config: rzpConfig } = getRazorpayClient();

    // If existing payment is still Pending, reuse the exact same Razorpay order ID
    if (order.payment && order.payment.status === "Pending") {
      return res.json({
        orderId: order.payment.razorpayOrderId,
        amount: Math.round(toNumber(order.payment.amount) * 100),
        currency: order.payment.currency || "INR",
        keyId: rzpConfig.keyId,
        mode: rzpConfig.mode,
        paymentId: order.payment.id,
        dbOrderId: order.id,
      });
    }

    // If previous payment Failed, create a fresh Razorpay order and update the order's payment link atomically
    const amount = Math.round(toNumber(order.totalAmount));
    const rzpOrder = await rzpClient.orders.create({
      amount: amount * 100,
      currency: "INR",
      receipt: `retry_${String(order.id).slice(-8)}_${Date.now()}`,
    });

    const newPayment = await prisma.$transaction(async (tx) => {
      const created = await tx.payment.create({
        data: {
          userId: req.user.id,
          razorpayOrderId: rzpOrder.id,
          amount,
          currency: "INR",
          status: "Pending",
          items: order.payment?.items || [],
          couponUsed: order.payment?.couponUsed || "",
          shippingAddress: order.shippingAddress,
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: {
          paymentId: created.id,
          status: "Pending",
        },
      });

      return created;
    });

    return res.json({
      orderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      keyId: rzpConfig.keyId,
      mode: rzpConfig.mode,
      paymentId: newPayment.id,
      dbOrderId: order.id,
    });
  } catch (error) {
    next(error);
  }
};

// Verify Payment Signature & Confirm Order
const verifySignature = async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res
        .status(400)
        .json({ message: "Verification parameters missing" });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) {
      return res
        .status(503)
        .json({ message: "Payment verification is not configured" });
    }

    const generatedSignature = crypto
      .createHmac("sha256", secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (!signaturesMatch(generatedSignature, razorpay_signature)) {
      return res
        .status(400)
        .json({ success: false, message: "Payment verification failed" });
    }

    const { payment, order, newlyCaptured } = await settleCapturedPayment({
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      userId: req.user.id,
    });

    const serializedOrder = serializeOrder(order);

    if (newlyCaptured && req.user.email) {
      try {
        await sendOrderConfirmation(req.user.email, serializedOrder);
      } catch (mailErr) {
        console.error(
          "Failed to send order confirmation email:",
          mailErr.message
        );
      }
    }

    return res.json({
      success: true,
      message: "Payment verified successfully",
      payment: serializePayment(payment),
      order: serializedOrder,
    });
  } catch (error) {
    next(error);
  }
};

// Webhook Notifications Handler (asynchronous events, idempotent)
const handleWebhook = async (req, res, next) => {
  try {
    const signature = req.headers["x-razorpay-signature"];
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (process.env.NODE_ENV === "production" && !webhookSecret) {
      return res
        .status(503)
        .json({ message: "Webhook secret is not configured" });
    }

    if (webhookSecret) {
      if (!signature) {
        return res.status(400).json({ message: "Missing webhook signature" });
      }
      const rawPayload = req.rawBody || JSON.stringify(req.body);
      const digest = crypto
        .createHmac("sha256", webhookSecret)
        .update(rawPayload)
        .digest("hex");

      if (!signaturesMatch(digest, signature)) {
        return res.status(400).json({ message: "Invalid webhook signature" });
      }
    }

    const event = req.body?.event;
    const paymentEntity = req.body?.payload?.payment?.entity;
    const orderId = paymentEntity?.order_id;

    if (orderId) {
      const payment = await prisma.payment.findUnique({
        where: { razorpayOrderId: orderId },
        include: { user: { select: { email: true } } },
      });

      if (payment) {
        if (event === "payment.captured") {
          const { order, newlyCaptured } = await settleCapturedPayment({
            razorpayOrderId: orderId,
            razorpayPaymentId: paymentEntity.id,
          });

          if (newlyCaptured && order && payment.user?.email) {
            try {
              await sendOrderConfirmation(
                payment.user.email,
                serializeOrder(order)
              );
            } catch (mailErr) {
              console.error(
                "Failed to send webhook order confirmation email:",
                mailErr.message
              );
            }
          }
        } else if (
          event === "payment.failed" ||
          event === "payment.disputed"
        ) {
          await markPaymentFailed({
            razorpayOrderId: orderId,
            razorpayPaymentId: paymentEntity.id,
          });
        }
      }
    }

    return res.json({ status: "ok" });
  } catch (error) {
    next(error);
  }
};

// Retrieve User's Payment History
const getPaymentHistory = async (req, res, next) => {
  try {
    const history = await prisma.payment.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: "desc" },
    });
    return res.json(history.map(serializePayment));
  } catch (error) {
    next(error);
  }
};

// Initiate Refund (Admin Only)
const initiateRefund = async (req, res, next) => {
  try {
    const { paymentId } = req.params;
    if (!isValidUuid(paymentId)) {
      return res.status(400).json({ message: "Invalid payment ID" });
    }

    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
    });
    if (!payment) {
      return res.status(404).json({ message: "Payment record not found" });
    }

    if (payment.status !== "Captured") {
      return res
        .status(400)
        .json({ message: "Only captured payments can be refunded" });
    }

    if (!payment.razorpayPaymentId) {
      return res
        .status(400)
        .json({ message: "No Razorpay payment ID mapped" });
    }

    const { client: rzpClient } = getRazorpayClient();
    const refund = await rzpClient.payments.refund(
      payment.razorpayPaymentId,
      {
        amount: Math.round(toNumber(payment.amount) * 100),
      }
    );

    const updatedPayment = await prisma.$transaction(async (tx) => {
      const p = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "Refunded",
          refundId: refund.id,
        },
      });

      const linkedOrder = await tx.order.findUnique({
        where: { paymentId: payment.id },
        select: { id: true },
      });

      if (linkedOrder) {
        await tx.order.update({
          where: { id: linkedOrder.id },
          data: { status: "Returned" },
        });
      }

      return p;
    });

    return res.json({
      message: "Refund initiated successfully",
      payment: serializePayment(updatedPayment),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPaymentConfig,
  createOrder,
  retryOrderPayment,
  verifySignature,
  handleWebhook,
  getPaymentHistory,
  initiateRefund,
};
