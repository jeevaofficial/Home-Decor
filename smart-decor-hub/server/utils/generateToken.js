const jwt = require("jsonwebtoken");

const generateToken = (id) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not configured");
  }

  return jwt.sign({ id }, secret, {
    algorithm: "HS256",
    expiresIn: "7d",
  });
};

module.exports = generateToken;
