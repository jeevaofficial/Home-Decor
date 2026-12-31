const express = require("express");
const { protect, admin } = require("../middleware/authMiddleware");
const {
  getMyOrders,
  getOrderById,
  getAllOrders,
  updateOrderStatus,
  cancelOrder,
  downloadInvoice,
} = require("../controllers/orderController");

const router = express.Router();

// All routes require user login
router.use(protect);

router.get("/my-orders", getMyOrders);
router.get("/all", admin, getAllOrders);
router.get("/:orderId", getOrderById);
router.put("/:orderId/status", admin, updateOrderStatus);
router.put("/:orderId/cancel", cancelOrder);
router.get("/:orderId/invoice", downloadInvoice);

module.exports = router;
