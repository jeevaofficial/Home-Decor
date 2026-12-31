const { prisma } = require("../config/prisma");
const { isValidUuid, serializeCart } = require("../utils/serializers");

const cartInclude = {
  items: {
    include: {
      product: {
        include: { category: true },
      },
    },
    orderBy: { id: "asc" },
  },
};

const getOrCreateCart = async (userId) => {
  const existing = await prisma.cart.findUnique({
    where: { userId },
    include: cartInclude,
  });

  if (existing) return existing;

  return prisma.cart.create({
    data: { userId },
    include: cartInclude,
  });
};

// Get or Create Cart
const getCart = async (req, res, next) => {
  try {
    const cart = await getOrCreateCart(req.user.id);
    return res.json(serializeCart(cart));
  } catch (error) {
    next(error);
  }
};

// Add Item to Cart
const addToCart = async (req, res, next) => {
  try {
    const { productId, quantity } = req.body;
    const qty = Math.floor(Number(quantity) || 1);

    if (!isValidUuid(productId)) {
      return res.status(400).json({ message: "Invalid product ID" });
    }
    if (!Number.isFinite(qty) || qty < 1) {
      return res.status(400).json({ message: "Quantity must be at least 1" });
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, status: true, stock: true, price: true },
    });

    if (!product || product.status !== "Active") {
      return res.status(404).json({ message: "Product not found" });
    }

    if (Number(product.price) <= 0) {
      return res.status(400).json({
        message: "This product requires a custom quote before online booking.",
      });
    }

    if (product.stock <= 0) {
      return res.status(400).json({
        message: "This product is currently out of stock. Please request a quote.",
      });
    }

    const cart = await getOrCreateCart(req.user.id);
    const existingItem = await prisma.cartItem.findUnique({
      where: {
        cartId_productId: {
          cartId: cart.id,
          productId,
        },
      },
    });

    const newQuantity = existingItem ? existingItem.quantity + qty : qty;
    if (product.stock > 0 && newQuantity > product.stock) {
      return res.status(400).json({
        message: `Only ${product.stock} unit(s) available in stock`,
      });
    }

    if (existingItem) {
      await prisma.cartItem.update({
        where: { id: existingItem.id },
        data: { quantity: newQuantity },
      });
    } else {
      await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId,
          quantity: qty,
        },
      });
    }

    const updatedCart = await prisma.cart.findUnique({
      where: { id: cart.id },
      include: cartInclude,
    });

    return res.status(201).json(serializeCart(updatedCart));
  } catch (error) {
    next(error);
  }
};

// Update Item Quantity
const updateCartItem = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const qty = Math.floor(Number(req.body.quantity));

    if (!isValidUuid(productId)) {
      return res.status(400).json({ message: "Invalid product ID" });
    }
    if (Number.isNaN(qty) || qty < 1) {
      return res.status(400).json({ message: "Quantity must be at least 1" });
    }

    const cart = await prisma.cart.findUnique({
      where: { userId: req.user.id },
      select: { id: true },
    });
    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    const existingItem = await prisma.cartItem.findUnique({
      where: {
        cartId_productId: {
          cartId: cart.id,
          productId,
        },
      },
      include: { product: { select: { stock: true } } },
    });

    if (!existingItem) {
      return res.status(404).json({ message: "Item not found in cart" });
    }

    if (existingItem.product && existingItem.product.stock > 0 && qty > existingItem.product.stock) {
      return res.status(400).json({
        message: `Only ${existingItem.product.stock} unit(s) available in stock`,
      });
    }

    await prisma.cartItem.update({
      where: { id: existingItem.id },
      data: { quantity: qty },
    });

    const updatedCart = await prisma.cart.findUnique({
      where: { id: cart.id },
      include: cartInclude,
    });

    return res.json(serializeCart(updatedCart));
  } catch (error) {
    next(error);
  }
};

// Remove Item from Cart
const removeCartItem = async (req, res, next) => {
  try {
    const { productId } = req.params;
    if (!isValidUuid(productId)) {
      return res.status(400).json({ message: "Invalid product ID" });
    }

    const cart = await prisma.cart.findUnique({
      where: { userId: req.user.id },
      select: { id: true },
    });
    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    await prisma.cartItem.deleteMany({
      where: {
        cartId: cart.id,
        productId,
      },
    });

    const updatedCart = await prisma.cart.findUnique({
      where: { id: cart.id },
      include: cartInclude,
    });

    return res.json(serializeCart(updatedCart));
  } catch (error) {
    next(error);
  }
};

// Sync Guest Cart
const syncCart = async (req, res, next) => {
  try {
    const { items } = req.body;

    if (!Array.isArray(items)) {
      return res.status(400).json({ message: "Items must be an array" });
    }

    const cart = await getOrCreateCart(req.user.id);

    for (const guestItem of items) {
      const productId = guestItem?.product;
      if (!isValidUuid(productId)) continue;

      const qty = Math.floor(Number(guestItem.quantity) || 1);
      if (qty < 1) continue;

      const product = await prisma.product.findUnique({
        where: { id: productId },
        select: { id: true, status: true },
      });
      if (!product || product.status !== "Active") continue;

      const existingItem = await prisma.cartItem.findUnique({
        where: {
          cartId_productId: {
            cartId: cart.id,
            productId,
          },
        },
      });

      if (existingItem) {
        await prisma.cartItem.update({
          where: { id: existingItem.id },
          data: { quantity: existingItem.quantity + qty },
        });
      } else {
        await prisma.cartItem.create({
          data: {
            cartId: cart.id,
            productId,
            quantity: qty,
          },
        });
      }
    }

    const updatedCart = await prisma.cart.findUnique({
      where: { id: cart.id },
      include: cartInclude,
    });

    return res.json(serializeCart(updatedCart));
  } catch (error) {
    next(error);
  }
};

// Clear Entire Cart
const clearCart = async (req, res, next) => {
  try {
    const cart = await getOrCreateCart(req.user.id);

    await prisma.cartItem.deleteMany({
      where: { cartId: cart.id },
    });

    const updatedCart = await prisma.cart.findUnique({
      where: { id: cart.id },
      include: cartInclude,
    });

    return res.json(serializeCart(updatedCart));
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCart,
  addToCart,
  updateCartItem,
  removeCartItem,
  syncCart,
  clearCart,
};
