const PDFDocument = require("pdfkit");
const { prisma } = require("../config/prisma");
const { sendOrderStatusUpdate } = require("../services/mailService");
const {
  isValidUuid,
  serializeOrder,
  toNumber,
} = require("../utils/serializers");

const ALLOWED_ORDER_STATUSES = [
  "Pending",
  "Confirmed",
  "Packed",
  "Shipped",
  "Delivered",
  "Cancelled",
  "Returned",
];

// Get customer's orders
const getMyOrders = async (req, res, next) => {
  try {
    const orders = await prisma.order.findMany({
      where: { userId: req.user.id },
      include: {
        items: true,
        payment: {
          select: {
            id: true,
            razorpayOrderId: true,
            razorpayPaymentId: true,
            status: true,
            amount: true,
            currency: true,
            refundId: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return res.json(orders.map(serializeOrder));
  } catch (error) {
    next(error);
  }
};

// Get single order details (owner or admin only)
const getOrderById = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    if (!isValidUuid(orderId)) {
      return res.status(400).json({ message: "Invalid order ID" });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: { select: { id: true, name: true, email: true } },
        items: true,
        payment: {
          select: {
            id: true,
            razorpayOrderId: true,
            razorpayPaymentId: true,
            status: true,
            amount: true,
            currency: true,
            refundId: true,
          },
        },
      },
    });

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    if (
      req.user.role !== "admin" &&
      String(order.userId) !== String(req.user.id)
    ) {
      return res
        .status(403)
        .json({ message: "Not authorized to access this order" });
    }

    return res.json(serializeOrder(order));
  } catch (error) {
    next(error);
  }
};

// Get all orders (Admin only)
const getAllOrders = async (req, res, next) => {
  try {
    const orders = await prisma.order.findMany({
      include: {
        user: { select: { id: true, name: true, email: true } },
        items: true,
        payment: {
          select: {
            id: true,
            razorpayOrderId: true,
            razorpayPaymentId: true,
            status: true,
            amount: true,
            currency: true,
            refundId: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return res.json(orders.map(serializeOrder));
  } catch (error) {
    next(error);
  }
};

// Update order status (Admin only)
const updateOrderStatus = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { status, carrier, trackingNumber } = req.body;

    if (!isValidUuid(orderId)) {
      return res.status(400).json({ message: "Invalid order ID" });
    }

    if (status !== undefined && !ALLOWED_ORDER_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `Status must be one of: ${ALLOWED_ORDER_STATUSES.join(", ")}`,
      });
    }

    const existing = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true },
    });
    if (!existing) {
      return res.status(404).json({ message: "Order not found" });
    }

    const data = {};
    if (status !== undefined) data.status = status;
    if (carrier !== undefined) data.carrier = String(carrier).trim();
    if (trackingNumber !== undefined)
      data.trackingNumber = String(trackingNumber).trim();

    const order = await prisma.order.update({
      where: { id: orderId },
      data,
      include: {
        user: { select: { id: true, name: true, email: true } },
        items: true,
        payment: {
          select: {
            id: true,
            razorpayOrderId: true,
            razorpayPaymentId: true,
            status: true,
            amount: true,
            currency: true,
            refundId: true,
          },
        },
      },
    });

    const serialized = serializeOrder(order);

    // Trigger asynchronous fulfillment email notification
    if (order.user && order.user.email) {
      try {
        await sendOrderStatusUpdate(order.user.email, serialized);
      } catch (mailErr) {
        console.error("Failed to send fulfillment notification email:", mailErr.message);
      }
    }

    return res.json(serialized);
  } catch (error) {
    next(error);
  }
};

// Cancel order (owner for Pending/Confirmed, or Admin)
const cancelOrder = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    if (!isValidUuid(orderId)) {
      return res.status(400).json({ message: "Invalid order ID" });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true, payment: true },
    });

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    const isOwner = String(order.userId) === String(req.user.id);
    if (req.user.role !== "admin" && !isOwner) {
      return res
        .status(403)
        .json({ message: "Not authorized to cancel this order" });
    }

    if (
      req.user.role !== "admin" &&
      !["Pending", "Confirmed"].includes(order.status)
    ) {
      return res.status(400).json({
        message: "Only pending or confirmed orders can be cancelled",
      });
    }

    if (order.status === "Cancelled") {
      return res.json(serializeOrder(order));
    }

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: { status: "Cancelled" },
      include: {
        user: { select: { id: true, name: true, email: true } },
        items: true,
        payment: {
          select: {
            id: true,
            razorpayOrderId: true,
            razorpayPaymentId: true,
            status: true,
            amount: true,
            currency: true,
            refundId: true,
          },
        },
      },
    });

    return res.json(serializeOrder(updated));
  } catch (error) {
    next(error);
  }
};

// Generate Invoice PDF (owner or admin only)
const downloadInvoice = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: { select: { id: true, name: true, email: true } },
        items: true,
        payment: { select: { status: true } },
      },
    });

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    const orderUserId = order.user?.id || order.user?._id || order.userId || order.user;
    const reqUserId = req.user.id || req.user._id;
    if (
      req.user.role !== "admin" &&
      String(orderUserId) !== String(reqUserId)
    ) {
      return res
        .status(403)
        .json({ message: "Not authorized to access this invoice" });
    }

    const invoiceId = String(order.id || order._id);
    const totalAmount = toNumber(order.totalAmount);
    const shipping = order.shippingAddress || {};
    const items = Array.isArray(order.items) ? order.items : [];
    const paymentStatus = order.payment?.status || "Captured";

    // Set headers for file stream download
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=invoice_${invoiceId}.pdf`
    );
    res.setHeader("Content-Type", "application/pdf");

    const doc = new PDFDocument({ margin: 50 });
    doc.pipe(res);

    // BRANDING HEADER
    doc
      .fillColor("#991B1B")
      .fontSize(20)
      .text("BEST HOME DECORS", 50, 50);

    doc
      .fillColor("#4b5563")
      .fontSize(9)
      .text("Shop No: 86, Alasanatham Road, Jai Nagar, Hosur - 635109", 50, 75)
      .text("Phone: +91 7810077097 | besthomedecorshosur@gmail.com", 50, 88);

    doc
      .fillColor("#111827")
      .fontSize(14)
      .text("INVOICE", 400, 50, { align: "right" });

    doc
      .fillColor("#4b5563")
      .fontSize(9)
      .text(`Invoice No: INV-${invoiceId.slice(-6).toUpperCase()}`, 400, 70, {
        align: "right",
      })
      .text(
        `Date: ${new Date(order.createdAt).toLocaleDateString("en-IN")}`,
        400,
        82,
        { align: "right" }
      )
      .text(`Payment Status: ${paymentStatus.toUpperCase()}`, 400, 94, {
        align: "right",
      });

    doc.moveTo(50, 115).lineTo(550, 115).stroke("#e5e7eb");

    // SHIPPING & CUSTOMER DETAILS
    doc
      .fillColor("#111827")
      .fontSize(10)
      .text("BILL TO:", 50, 135, { underline: true });

    doc
      .fillColor("#4b5563")
      .text(`Name: ${shipping.name || ""}`, 50, 150)
      .text(`Phone: ${shipping.phone || ""}`, 50, 162)
      .text(`Address: ${shipping.address || ""}`, 50, 174)
      .text(
        `${shipping.city || ""}, ${shipping.state || ""} - ${shipping.pincode || ""}`,
        50,
        186
      );

    doc.moveTo(50, 210).lineTo(550, 210).stroke("#e5e7eb");

    // TABLE HEADERS
    let y = 230;
    doc
      .fillColor("#111827")
      .fontSize(9)
      .text("Item Details", 50, y)
      .text("Price (INR)", 300, y, { width: 80, align: "right" })
      .text("Qty", 390, y, { width: 50, align: "center" })
      .text("Total (INR)", 450, y, { width: 100, align: "right" });

    doc.moveTo(50, y + 15).lineTo(550, y + 15).stroke("#991B1B");

    // TABLE ROWS
    y += 25;
    items.forEach((item) => {
      const unitPrice = toNumber(item.price);
      const qty = toNumber(item.quantity);
      doc
        .fillColor("#4b5563")
        .text(item.name, 50, y, { width: 230 })
        .text(unitPrice.toFixed(2), 300, y, { width: 80, align: "right" })
        .text(String(qty), 390, y, { width: 50, align: "center" })
        .text((unitPrice * qty).toFixed(2), 450, y, {
          width: 100,
          align: "right",
        });

      y += 20;
    });

    doc.moveTo(50, y).lineTo(550, y).stroke("#e5e7eb");

    // TOTALS CALCULATIONS
    y += 15;
    const subtotal = items.reduce(
      (sum, item) => sum + toNumber(item.price) * toNumber(item.quantity),
      0
    );
    const gst = subtotal * 0.18;

    doc
      .text("Subtotal:", 350, y, { align: "right", width: 100 })
      .text(subtotal.toFixed(2), 460, y, { align: "right", width: 90 });

    y += 15;
    doc
      .text("GST (18%):", 350, y, { align: "right", width: 100 })
      .text(gst.toFixed(2), 460, y, { align: "right", width: 90 });

    y += 15;
    doc
      .text("Grand Total (INR):", 350, y, { align: "right", width: 100 })
      .fillColor("#991B1B")
      .text(totalAmount.toFixed(2), 460, y, { align: "right", width: 90 });

    // FOOTER NOTE
    doc
      .fillColor("#9ca3af")
      .fontSize(8)
      .text(
        "Thank you for shopping with BEST HOME DECORS! This is a computer-generated invoice.",
        50,
        700,
        { align: "center" }
      );

    doc.end();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMyOrders,
  getOrderById,
  getAllOrders,
  updateOrderStatus,
  cancelOrder,
  downloadInvoice,
};
