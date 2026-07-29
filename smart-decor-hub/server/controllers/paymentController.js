const Razorpay = require("razorpay");
const crypto = require("crypto");
const Payment = require("../models/Payment");
const Order = require("../models/Order");
const Cart = require("../models/Cart");
const Product = require("../models/Product");
const { sendOrderConfirmation } = require("../services/mailService");

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || "rzp_test_placeholder_key",
  key_secret: process.env.RAZORPAY_KEY_SECRET || "placeholder_secret",
});

// Create Razorpay Order & Pending Order
const createOrder = async (req, res, next) => {
  try {
    const { couponCode, shippingAddress } = req.body;

    if (!shippingAddress || !shippingAddress.address || !shippingAddress.phone || !shippingAddress.name) {
      return res.status(400).json({ message: "Complete shipping details are required" });
    }

    // Get User's Cart
    const cart = await Cart.findOne({ user: req.user._id }).populate("items.product");
    if (!cart || cart.items.length === 0) {
      return res.status(400).json({ message: "Your cart is empty" });
    }

    // Calculate Grand Total securely (prevent client-side tampering)
    let subtotal = 0;
    const itemsSnapshot = [];

    cart.items.forEach((item) => {
      if (!item.product) return;
      const discount = item.product.discount || 0;
      const price = item.product.price * (1 - discount / 100);
      subtotal += price * item.quantity;
      itemsSnapshot.push({
        product: item.product._id,
        name: item.product.name,
        quantity: item.quantity,
        price: price,
      });
    });

    if (itemsSnapshot.length === 0) {
      return res.status(400).json({ message: "No valid products in cart" });
    }

    const gst = subtotal * 0.18; // 18% GST
    const deliveryCharge = subtotal > 0 && subtotal < 5000 ? 200 : 0; // Free above Rs. 5000

    let couponDiscount = 0;
    if (couponCode) {
      const formatted = couponCode.trim().toUpperCase();
      if (formatted === "DECOR10") {
        couponDiscount = subtotal * 0.1;
      } else if (formatted === "FESTIVE20") {
        couponDiscount = subtotal * 0.2;
      }
    }

    const grandTotal = Math.round(subtotal + gst + deliveryCharge - couponDiscount);

    // Create Order in Razorpay
    const options = {
      amount: grandTotal * 100, // in paisa
      currency: "INR",
      receipt: `receipt_order_${Date.now()}`,
    };

    const order = await razorpay.orders.create(options);

    // Store Payment record in DB (status Pending)
    const payment = await Payment.create({
      user: req.user._id,
      razorpayOrderId: order.id,
      amount: grandTotal,
      currency: "INR",
      status: "Pending",
      items: itemsSnapshot,
      couponUsed: couponCode || "",
      shippingAddress,
    });

    // Create a corresponding Pending Order record
    await Order.create({
      user: req.user._id,
      payment: payment._id,
      items: itemsSnapshot,
      totalAmount: grandTotal,
      shippingAddress,
      status: "Pending",
    });

    res.status(201).json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      paymentId: payment._id,
    });
  } catch (error) {
    next(error);
  }
};

// Verify Payment Signature & Confirm Order
const verifySignature = async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ message: "Verification parameters missing" });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET || "placeholder_secret";
    const generated_signature = crypto
      .createHmac("sha256", secret)
      .update(razorpay_order_id + "|" + razorpay_payment_id)
      .digest("hex");

    const payment = await Payment.findOne({ razorpayOrderId: razorpay_order_id });
    if (!payment) {
      return res.status(404).json({ message: "Transaction record not found" });
    }

    if (generated_signature === razorpay_signature) {
      // Payment Successful
      payment.status = "Captured";
      payment.razorpayPaymentId = razorpay_payment_id;
      payment.razorpaySignature = razorpay_signature;
      await payment.save();

      // Update Order Status to Confirmed
      const order = await Order.findOneAndUpdate(
        { payment: payment._id },
        { status: "Confirmed" },
        { new: true }
      );

      // Clear User's Cart
      await Cart.findOneAndUpdate({ user: req.user._id }, { items: [] });

      // Send confirmation email
      if (order && req.user.email) {
        try {
          await sendOrderConfirmation(req.user.email, order);
        } catch (mailErr) {
          console.error("Failed to send order confirmation email:", mailErr);
        }
      }

      return res.json({ success: true, message: "Payment verified successfully", payment, order });
    } else {
      // Verification Failed
      payment.status = "Failed";
      await payment.save();

      // Update Order to Cancelled
      await Order.findOneAndUpdate({ payment: payment._id }, { status: "Cancelled" });

      return res.status(400).json({ success: false, message: "Payment verification failed" });
    }
  } catch (error) {
    next(error);
  }
};

// Webhook Notifications Handler (asynchronous events)
const handleWebhook = async (req, res, next) => {
  try {
    const signature = req.headers["x-razorpay-signature"];
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (webhookSecret && signature) {
      const shasum = crypto.createHmac("sha256", webhookSecret);
      shasum.update(JSON.stringify(req.body));
      const digest = shasum.digest("hex");

      if (digest !== signature) {
        return res.status(400).json({ message: "Invalid webhook signature" });
      }
    }

    const event = req.body.event;
    const paymentEntity = req.body.payload.payment.entity;
    const orderId = paymentEntity.order_id;

    if (orderId) {
      const payment = await Payment.findOne({ razorpayOrderId: orderId }).populate("user", "email");
      if (payment) {
        if (event === "payment.captured") {
          payment.status = "Captured";
          payment.razorpayPaymentId = paymentEntity.id;
          await payment.save();

          // Update Order Status to Confirmed
          const order = await Order.findOneAndUpdate(
            { payment: payment._id },
            { status: "Confirmed" },
            { new: true }
          );

          // Clear Cart
          await Cart.findOneAndUpdate({ user: payment.user._id }, { items: [] });

          // Send confirmation email
          if (order && payment.user && payment.user.email) {
            try {
              await sendOrderConfirmation(payment.user.email, order);
            } catch (mailErr) {
              console.error("Failed to send webhook order confirmation email:", mailErr);
            }
          }
        } else if (event === "payment.failed" || event === "payment.disputed") {
          payment.status = "Failed";
          await payment.save();

          // Update Order Status to Cancelled
          await Order.findOneAndUpdate({ payment: payment._id }, { status: "Cancelled" });
        }
      }
    }

    res.json({ status: "ok" });
  } catch (error) {
    next(error);
  }
};

// Retrieve User's Order/Payment History
const getPaymentHistory = async (req, res, next) => {
  try {
    const history = await Payment.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(history);
  } catch (error) {
    next(error);
  }
};

// Initiate Refund (Admin Only)
const initiateRefund = async (req, res, next) => {
  try {
    const { paymentId } = req.params;

    const payment = await Payment.findById(paymentId);
    if (!payment) {
      return res.status(404).json({ message: "Payment record not found" });
    }

    if (payment.status !== "Captured") {
      return res.status(400).json({ message: "Only captured payments can be refunded" });
    }

    if (!payment.razorpayPaymentId) {
      return res.status(400).json({ message: "No Razorpay payment ID mapped" });
    }

    // Call Razorpay API to issue refund
    const refund = await razorpay.payments.refund(payment.razorpayPaymentId, {
      amount: payment.amount * 100, // refund full amount in paisa
    });

    payment.status = "Refunded";
    payment.refundId = refund.id;
    await payment.save();

    // Set linked Order status to Returned
    await Order.findOneAndUpdate({ payment: payment._id }, { status: "Returned" });

    res.json({ message: "Refund initiated successfully", payment });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createOrder,
  verifySignature,
  handleWebhook,
  getPaymentHistory,
  initiateRefund,
};
