import React, { createContext, useState, useEffect, useContext } from "react";
import { useAuth } from "./AuthContext";
import API from "../services/api";

const CartContext = createContext(null);

export const CartProvider = ({ children }) => {
  const { user } = useAuth();
  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cartOpen, setCartOpen] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [couponDiscountPercent, setCouponDiscountPercent] = useState(0);
  const [couponError, setCouponError] = useState("");
  const [couponSuccess, setCouponSuccess] = useState("");

  const getEffectivePrice = (product) => {
    if (!product) return 0;
    const discount = product.discount || 0;
    return product.price * (1 - discount / 100);
  };

  // Load cart data initially
  const loadCart = async () => {
    setLoading(true);
    if (user) {
      try {
        const response = await API.get("/cart");
        setCartItems(response.data.items || []);
      } catch (err) {
        console.error("Failed to load user cart:", err);
      }
    } else {
      const local = localStorage.getItem("guest_cart");
      if (local) {
        try {
          setCartItems(JSON.parse(local));
        } catch (e) {
          setCartItems([]);
        }
      }
    }
    setLoading(false);
  };

  // Effect to load / sync cart when user changes
  useEffect(() => {
    const handleAuthChange = async () => {
      if (user) {
        // Sync guest items if present
        const local = localStorage.getItem("guest_cart");
        if (local) {
          try {
            const guestItems = JSON.parse(local);
            if (guestItems.length > 0) {
              const payload = guestItems.map((item) => ({
                product: item.product._id || item.product,
                quantity: item.quantity,
              }));
              const response = await API.post("/cart/sync", { items: payload });
              setCartItems(response.data.items || []);
            } else {
              await loadCart();
            }
          } catch (err) {
            console.error("Cart sync failed:", err);
            await loadCart();
          } finally {
            localStorage.removeItem("guest_cart");
          }
        } else {
          await loadCart();
        }
      } else {
        await loadCart();
      }
    };
    handleAuthChange();
  }, [user]);

  // Persist guest cart locally
  const saveLocalCart = (items) => {
    setCartItems(items);
    localStorage.setItem("guest_cart", JSON.stringify(items));
  };

  // Add Item to Cart
  const addToCart = async (product, quantity = 1) => {
    const qty = Number(quantity) || 1;
    if (user) {
      try {
        const response = await API.post("/cart", { productId: product._id, quantity: qty });
        setCartItems(response.data.items || []);
        setCartOpen(true);
      } catch (err) {
        console.error("Failed to add to database cart:", err);
      }
    } else {
      const updated = [...cartItems];
      const existIdx = updated.findIndex((item) => item.product._id === product._id);
      if (existIdx > -1) {
        updated[existIdx].quantity += qty;
      } else {
        updated.push({ product, quantity: qty });
      }
      saveLocalCart(updated);
      setCartOpen(true);
    }
  };

  // Update Item Quantity
  const updateQuantity = async (productId, quantity) => {
    const qty = Number(quantity);
    if (qty < 1) return;

    if (user) {
      try {
        const response = await API.put(`/cart/${productId}`, { quantity: qty });
        setCartItems(response.data.items || []);
      } catch (err) {
        console.error("Failed to update cart quantity:", err);
      }
    } else {
      const updated = cartItems.map((item) =>
        item.product._id === productId ? { ...item, quantity: qty } : item
      );
      saveLocalCart(updated);
    }
  };

  // Remove Item from Cart
  const removeFromCart = async (productId) => {
    if (user) {
      try {
        const response = await API.delete(`/cart/${productId}`);
        setCartItems(response.data.items || []);
      } catch (err) {
        console.error("Failed to remove item from cart:", err);
      }
    } else {
      const updated = cartItems.filter((item) => item.product._id !== productId);
      saveLocalCart(updated);
    }
  };

  // Clear Entire Cart
  const clearCart = async () => {
    if (user) {
      try {
        const response = await API.delete("/cart");
        setCartItems(response.data.items || []);
      } catch (err) {
        console.error("Failed to clear database cart:", err);
      }
    } else {
      saveLocalCart([]);
    }
    setCouponCode("");
    setCouponDiscountPercent(0);
    setCouponSuccess("");
    setCouponError("");
  };

  // Apply Coupon
  const applyCoupon = (code) => {
    setCouponError("");
    setCouponSuccess("");
    const formattedCode = code.trim().toUpperCase();

    if (formattedCode === "DECOR10") {
      setCouponDiscountPercent(10);
      setCouponCode(formattedCode);
      setCouponSuccess("Promo code DECOR10 (10% OFF) applied successfully!");
    } else if (formattedCode === "FESTIVE20") {
      setCouponDiscountPercent(20);
      setCouponCode(formattedCode);
      setCouponSuccess("Promo code FESTIVE20 (20% OFF) applied successfully!");
    } else {
      setCouponDiscountPercent(0);
      setCouponCode("");
      setCouponError("Invalid coupon code. Try 'DECOR10' or 'FESTIVE20'.");
    }
  };

  // Cart Calculations
  const subtotal = cartItems.reduce((sum, item) => {
    if (!item.product) return sum;
    const price = getEffectivePrice(item.product);
    return sum + price * item.quantity;
  }, 0);

  const gst = subtotal * 0.18; // 18% GST
  const deliveryCharge = subtotal > 0 && subtotal < 5000 ? 200 : 0; // Free above Rs. 5000
  const couponDiscount = subtotal * (couponDiscountPercent / 100);
  const grandTotal = subtotal + gst + deliveryCharge - couponDiscount;

  // Toggle Cart Drawer
  const openCart = () => setCartOpen(true);
  const closeCart = () => setCartOpen(false);
  const toggleCart = () => setCartOpen((prev) => !prev);

  // Cart Items Count
  const cartCount = cartItems.reduce((count, item) => count + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        cartItems,
        loading,
        cartOpen,
        openCart,
        closeCart,
        toggleCart,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        applyCoupon,
        couponCode,
        couponDiscountPercent,
        couponSuccess,
        couponError,
        subtotal,
        gst,
        deliveryCharge,
        couponDiscount,
        grandTotal,
        cartCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
};
