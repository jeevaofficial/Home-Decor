const express = require("express");
const { protect, admin } = require("../middleware/authMiddleware");
const {
  createOrder,
  retryOrderPayment,
  verifySignature,
  handleWebhook,
  getPaymentHistory,
  initiateRefund,
} = require("../controllers/paymentController");

const router = express.Router();

// Webhook endpoint must be public and handles its own signature verification
router.post("/webhook", handleWebhook);

// Protected routes (require user login)
router.use(protect);

router.post("/order", createOrder);
router.post("/retry/:orderId", retryOrderPayment);
router.post("/verify", verifySignature);
router.get("/history", getPaymentHistory);

// Admin-only refund endpoint
router.post("/:paymentId/refund", admin, initiateRefund);

module.exports = router;
