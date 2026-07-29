const express = require("express");
const { protect, admin } = require("../middleware/authMiddleware");
const {
  getMyOrders,
  getAllOrders,
  updateOrderStatus,
  downloadInvoice,
} = require("../controllers/orderController");

const router = express.Router();

// All routes require user login
router.use(protect);

router.get("/my-orders", getMyOrders);
router.get("/all", admin, getAllOrders);
router.put("/:orderId/status", admin, updateOrderStatus);
router.get("/:orderId/invoice", downloadInvoice);

module.exports = router;
