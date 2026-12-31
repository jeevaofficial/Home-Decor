const express = require("express");
const { protect, admin } = require("../middleware/authMiddleware");
const {
  getActiveOffers,
  validateOffer,
  getAllOffers,
  createOffer,
  updateOffer,
  toggleOfferStatus,
  deleteOffer,
} = require("../controllers/offerController");

const router = express.Router();

// Public routes
router.get("/active", getActiveOffers);
router.post("/validate", validateOffer);

// Admin-only management routes
router.use(protect, admin);
router.route("/").get(getAllOffers).post(createOffer);
router.put("/:id/toggle", toggleOfferStatus);
router.route("/:id").put(updateOffer).delete(deleteOffer);

module.exports = router;
