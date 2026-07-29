const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const {
  getCart,
  addToCart,
  updateCartItem,
  removeCartItem,
  syncCart,
  clearCart,
} = require("../controllers/cartController");

const router = express.Router();

// All cart routes require authentication
router.use(protect);

router
  .route("/")
  .get(getCart)
  .post(addToCart)
  .delete(clearCart);

router.post("/sync", syncCart);

router
  .route("/:productId")
  .put(updateCartItem)
  .delete(removeCartItem);

module.exports = router;
