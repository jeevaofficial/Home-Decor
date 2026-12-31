const express = require("express");

const {
  getDashboardStats,
  getCustomers,
} = require("../controllers/dashboardController");

const { protect, admin } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", protect, admin, getDashboardStats);
router.get("/customers", protect, admin, getCustomers);

module.exports = router;
