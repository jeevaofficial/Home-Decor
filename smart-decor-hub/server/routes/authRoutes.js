const express = require("express");

const {
  registerUser,
  loginUser,
  getMe,
  updateMe,
} = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");
const { validateRegister, validateLogin } = require("../middleware/validation");

const router = express.Router();

router.post("/register", validateRegister, registerUser);
router.post("/login", validateLogin, loginUser);
router.route("/me").get(protect, getMe).put(protect, updateMe);

module.exports = router;
