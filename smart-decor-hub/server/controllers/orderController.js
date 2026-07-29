const Order = require("../models/Order");
const PDFDocument = require("pdfkit");
const { sendOrderStatusUpdate } = require("../services/mailService");

// Get customer's orders
const getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    next(error);
  }
};

// Get all orders (Admin only)
const getAllOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({})
      .populate("user", "name email")
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    next(error);
  }
};

// Update order status (Admin only)
const updateOrderStatus = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { status, carrier, trackingNumber } = req.body;

    const order = await Order.findById(orderId).populate("user", "name email");
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    if (status) order.status = status;
    if (carrier !== undefined) order.carrier = carrier;
    if (trackingNumber !== undefined) order.trackingNumber = trackingNumber;

    await order.save();

    // Trigger asynchronous fulfillment email notification
    if (order.user && order.user.email) {
      try {
        await sendOrderStatusUpdate(order.user.email, order);
      } catch (mailErr) {
        console.error("Failed to send fulfillment notification email:", mailErr);
      }
    }

    res.json(order);
  } catch (error) {
    next(error);
  }
};

// Generate Invoice PDF
const downloadInvoice = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const order = await Order.findById(orderId).populate("user", "name email");

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    // Set headers for file stream download
    res.setHeader("Content-Disposition", `attachment; filename=invoice_${order._id}.pdf`);
    res.setHeader("Content-Type", "application/pdf");

    const doc = new PDFDocument({ margin: 50 });
    doc.pipe(res);

    // BRANDING HEADER
    doc
      .fillColor("#9A3412")
      .fontSize(20)
      .text("BEST HOME DECORS", 50, 50, { bold: true });
    
    doc
      .fillColor("#4b5563")
      .fontSize(9)
      .text("Hosur, Tamil Nadu, India", 50, 75)
      .text("Phone: +91 98765 43210 | info@besthomedecors.com", 50, 88);

    doc
      .fillColor("#111827")
      .fontSize(14)
      .text("INVOICE", 400, 50, { align: "right" });
    
    doc
      .fillColor("#4b5563")
      .fontSize(9)
      .text(`Invoice No: INV-${order._id.toString().slice(-6).toUpperCase()}`, 400, 70, { align: "right" })
      .text(`Date: ${new Date(order.createdAt).toLocaleDateString("en-IN")}`, 400, 82, { align: "right" })
      .text(`Payment Status: PAID`, 400, 94, { align: "right" });

    doc.moveTo(50, 115).lineTo(550, 115).stroke("#e5e7eb");

    // SHIPPING & CUSTOMER DETAILS
    doc
      .fillColor("#111827")
      .fontSize(10)
      .text("BILL TO:", 50, 135, { underline: true });

    doc
      .fillColor("#4b5563")
      .text(`Name: ${order.shippingAddress.name}`, 50, 150)
      .text(`Phone: ${order.shippingAddress.phone}`, 50, 162)
      .text(`Address: ${order.shippingAddress.address}`, 50, 174)
      .text(`${order.shippingAddress.city}, ${order.shippingAddress.state} - ${order.shippingAddress.pincode}`, 50, 186);

    doc.moveTo(50, 210).lineTo(550, 210).stroke("#e5e7eb");

    // TABLE HEADERS
    let y = 230;
    doc
      .fillColor("#111827")
      .fontSize(9)
      .text("Item Details", 50, y, { bold: true })
      .text("Price (INR)", 300, y, { width: 80, align: "right" })
      .text("Qty", 390, y, { width: 50, align: "center" })
      .text("Total (INR)", 450, y, { width: 100, align: "right" });

    doc.moveTo(50, y + 15).lineTo(550, y + 15).stroke("#9A3412");

    // TABLE ROWS
    y += 25;
    order.items.forEach((item) => {
      doc
        .fillColor("#4b5563")
        .text(item.name, 50, y, { width: 230 })
        .text(item.price.toFixed(2), 300, y, { width: 80, align: "right" })
        .text(item.quantity.toString(), 390, y, { width: 50, align: "center" })
        .text((item.price * item.quantity).toFixed(2), 450, y, { width: 100, align: "right" });

      y += 20;
    });

    doc.moveTo(50, y).lineTo(550, y).stroke("#e5e7eb");

    // TOTALS CALCULATIONS
    y += 15;
    const subtotal = order.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const gst = subtotal * 0.18;
    const delivery = order.totalAmount - (subtotal + gst); // Back-calculate delivery & discounts if combined

    doc
      .text("Subtotal:", 350, y, { align: "right", width: 100 })
      .text(subtotal.toFixed(2), 460, y, { align: "right", width: 90 });
    
    y += 15;
    doc
      .text("GST (18%):", 350, y, { align: "right", width: 100 })
      .text(gst.toFixed(2), 460, y, { align: "right", width: 90 });

    y += 15;
    doc
      .text("Grand Total (INR):", 350, y, { align: "right", width: 100, bold: true })
      .fillColor("#9A3412")
      .text(order.totalAmount.toFixed(2), 460, y, { align: "right", width: 90, bold: true });

    // FOOTER NOTE
    doc
      .fillColor("#9ca3af")
      .fontSize(8)
      .text("Thank you for shopping with BEST HOME DECORS! This is a computer-generated invoice.", 50, 700, { align: "center" });

    doc.end();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMyOrders,
  getAllOrders,
  updateOrderStatus,
  downloadInvoice,
};
