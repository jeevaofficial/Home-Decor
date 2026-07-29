import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import API from "../services/api";
import { X, Plus, Minus, Trash2, ShoppingBag, Send, CreditCard } from "lucide-react";
import { useCart } from "../context/CartContext";
import { formatPrice } from "../utils/formatPrice";
import { BUSINESS } from "../constants/business";

const CartDrawer = () => {
  const {
    cartItems,
    cartOpen,
    closeCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    applyCoupon,
    couponCode,
    couponSuccess,
    couponError,
    subtotal,
    gst,
    deliveryCharge,
    couponDiscount,
    grandTotal,
    cartCount,
  } = useCart();

  const [promoInput, setPromoInput] = useState("");
  const navigate = useNavigate();
  const { user } = useAuth();
  const [isPaying, setIsPaying] = useState(false);
  const [shippingAddress, setShippingAddress] = useState({
    name: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
  });
  const [showAddressForm, setShowAddressForm] = useState(true);

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleOnlinePayment = async () => {
    if (!user) {
      alert("Please log in to complete your checkout securely online.");
      closeCart();
      navigate("/admin/login");
      return;
    }

    if (!shippingAddress.name || !shippingAddress.phone || !shippingAddress.address || !shippingAddress.city || !shippingAddress.state || !shippingAddress.pincode) {
      alert("Please fill in all shipping details first.");
      setShowAddressForm(true);
      return;
    }

    setIsPaying(true);
    const resScript = await loadRazorpayScript();
    if (!resScript) {
      alert("Failed to load Razorpay SDK. Verify internet connectivity.");
      setIsPaying(false);
      return;
    }

    try {
      const orderRes = await API.post("/payment/order", { couponCode, shippingAddress });
      const { orderId, amount, currency } = orderRes.data;

      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID || "rzp_test_placeholder_key",
        amount: amount,
        currency: currency,
        name: "BEST HOME DECORS",
        description: "Payment for Showroom items",
        image: "https://images.unsplash.com/photo-1629851179768-3069b165b4ec?w=100&q=80",
        order_id: orderId,
        handler: async function (response) {
          try {
            await API.post("/payment/verify", {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            alert("Payment successful! Redirecting to orders.");
            clearCart();
            closeCart();
            navigate("/orders");
          } catch (verifyErr) {
            console.error("Payment verification failed:", verifyErr);
            alert("Payment verification failed. Please check order status in profile.");
            closeCart();
            navigate("/orders");
          }
        },
        theme: {
          color: "#9A3412",
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      console.error("Error creating payment order:", err);
      alert(err.response?.data?.message || "Failed to initiate online payment.");
    } finally {
      setIsPaying(false);
    }
  };

  const handlePromoSubmit = (e) => {
    e.preventDefault();
    applyCoupon(promoInput);
  };

  const getEffectivePrice = (product) => {
    if (!product) return 0;
    const discount = product.discount || 0;
    return product.price * (1 - discount / 100);
  };

  const generateWhatsAppMessage = () => {
    let message = `*NEW ORDER INQUIRY - BEST HOME DECORS*\n\n`;
    message += `I would like to place an order/request a quote for the following showroom items:\n\n`;

    cartItems.forEach((item, idx) => {
      if (!item.product) return;
      const price = getEffectivePrice(item.product);
      message += `${idx + 1}. *${item.product.name}*\n`;
      message += `   SKU: ${item.product.sku || "N/A"}\n`;
      message += `   Qty: ${item.quantity} x ${formatPrice(price)}\n`;
      message += `   Subtotal: ${formatPrice(price * item.quantity)}\n\n`;
    });

    message += `*PRICING SUMMARY*:\n`;
    message += `-------------------------\n`;
    message += `Subtotal: ${formatPrice(subtotal)}\n`;
    message += `GST (18%): ${formatPrice(gst)}\n`;
    message += `Delivery: ${deliveryCharge === 0 ? "FREE" : formatPrice(deliveryCharge)}\n`;
    if (couponDiscount > 0) {
      message += `Promo Discount (${couponCode}): -${formatPrice(couponDiscount)}\n`;
    }
    message += `*Grand Total: ${formatPrice(grandTotal)}*\n\n`;

    if (shippingAddress.name) {
      message += `*SHIPPING DETAILS*:\n`;
      message += `Name: ${shippingAddress.name}\n`;
      message += `Phone: ${shippingAddress.phone}\n`;
      message += `Address: ${shippingAddress.address}, ${shippingAddress.city}, ${shippingAddress.state} - ${shippingAddress.pincode}\n\n`;
    }

    message += `Please confirm availability and share installation booking details. Thank you!`;

    return `https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(message)}`;
  };

  if (!cartOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-sans">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-accent-charcoal bg-opacity-50 backdrop-blur-sm transition-opacity"
        onClick={closeCart}
      />

      {/* Sliding Panel */}
      <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col h-full border-l border-gray-100">
          {/* Header */}
          <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="text-primary-700" size={20} />
              <h2 className="font-bold text-accent-charcoal text-lg">Your Cart</h2>
              <span className="bg-primary-50 text-primary-700 text-xs font-bold px-2 py-0.5 rounded-full border border-primary-100/50">
                {cartCount} {cartCount === 1 ? "item" : "items"}
              </span>
            </div>
            <button
              onClick={closeCart}
              className="text-gray-400 hover:text-gray-600 focus:outline-none p-1"
            >
              <X size={20} />
            </button>
          </div>

          {/* Cart Items List */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {cartItems.length > 0 ? (
              cartItems.map((item) => {
                if (!item.product) return null;
                const discountPrice = getEffectivePrice(item.product);
                const hasDiscount = item.product.discount > 0;

                return (
                  <div
                    key={item.product._id}
                    className="flex gap-4 p-4 bg-gray-50 bg-opacity-40 border border-gray-100 rounded-2xl"
                  >
                    {/* Thumbnail */}
                    <div className="w-16 h-16 rounded-xl overflow-hidden border border-gray-100 bg-white flex-shrink-0">
                      <img
                        src={item.product.image}
                        alt={item.product.name}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    {/* Item Details */}
                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start">
                          <h4 className="font-bold text-xs text-accent-charcoal leading-tight line-clamp-1">
                            {item.product.name}
                          </h4>
                          <button
                            onClick={() => removeFromCart(item.product._id)}
                            className="text-gray-400 hover:text-red-500 p-0.5"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                        <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider block mt-0.5">
                          SKU: {item.product.sku || "N/A"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between mt-2">
                        {/* Quantity adjust */}
                        <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden bg-white">
                          <button
                            onClick={() => updateQuantity(item.product._id, item.quantity - 1)}
                            className="p-1 hover:bg-gray-50 text-gray-500"
                            disabled={item.quantity <= 1}
                          >
                            <Minus size={12} />
                          </button>
                          <span className="px-2.5 text-xs font-bold text-accent-charcoal">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(item.product._id, item.quantity + 1)}
                            className="p-1 hover:bg-gray-50 text-gray-500"
                          >
                            <Plus size={12} />
                          </button>
                        </div>

                        {/* Price */}
                        <div className="text-right">
                          <span className="font-bold text-xs text-accent-charcoal">
                            {formatPrice(discountPrice * item.quantity)}
                          </span>
                          {hasDiscount && (
                            <span className="text-[10px] text-gray-400 line-through block leading-none">
                              {formatPrice(item.product.price * item.quantity)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="h-full flex flex-col justify-center items-center text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-primary-50 text-primary-600 flex items-center justify-center">
                  <ShoppingBag size={28} />
                </div>
                <div>
                  <h3 className="font-bold text-accent-charcoal">Your Cart is Empty</h3>
                  <p className="text-gray-400 text-xs mt-1 max-w-[240px] mx-auto">
                    Looks like you haven't added any home decor items to your showroom cart yet.
                  </p>
                </div>
                <button
                  onClick={closeCart}
                  className="btn-primary text-xs py-2.5 px-6 rounded-full"
                >
                  Start Shopping
                </button>
              </div>
            )}
          </div>

          {/* Footer - Summary & Checkout */}
          {cartItems.length > 0 && (
            <div className="border-t border-gray-100 p-6 bg-white space-y-4 shadow-[0_-8px_30px_rgb(0,0,0,0.02)] max-h-[60%] overflow-y-auto">
              
              {/* Shipping Address Section */}
              <div className="border border-gray-100 rounded-2xl p-4 bg-gray-50 bg-opacity-30 space-y-2">
                <button
                  type="button"
                  onClick={() => setShowAddressForm(!showAddressForm)}
                  className="w-full flex justify-between items-center text-xs font-bold text-accent-charcoal focus:outline-none"
                >
                  <span>Shipping Address Details</span>
                  <span className="text-primary-700">{showAddressForm ? "Hide" : "Edit/Fill"}</span>
                </button>
                
                {showAddressForm ? (
                  <div className="grid grid-cols-2 gap-2 mt-2">
                    <input
                      type="text"
                      placeholder="Receiver Name"
                      value={shippingAddress.name}
                      onChange={(e) => setShippingAddress({ ...shippingAddress, name: e.target.value })}
                      className="col-span-2 bg-white border border-gray-200 rounded-xl px-3 py-2 text-[11px] focus:outline-none focus:border-primary-500"
                    />
                    <input
                      type="text"
                      placeholder="Contact Phone"
                      value={shippingAddress.phone}
                      onChange={(e) => setShippingAddress({ ...shippingAddress, phone: e.target.value })}
                      className="col-span-2 bg-white border border-gray-200 rounded-xl px-3 py-2 text-[11px] focus:outline-none focus:border-primary-500"
                    />
                    <input
                      type="text"
                      placeholder="Street Address, Locality"
                      value={shippingAddress.address}
                      onChange={(e) => setShippingAddress({ ...shippingAddress, address: e.target.value })}
                      className="col-span-2 bg-white border border-gray-200 rounded-xl px-3 py-2 text-[11px] focus:outline-none focus:border-primary-500"
                    />
                    <input
                      type="text"
                      placeholder="City"
                      value={shippingAddress.city}
                      onChange={(e) => setShippingAddress({ ...shippingAddress, city: e.target.value })}
                      className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-[11px] focus:outline-none focus:border-primary-500"
                    />
                    <input
                      type="text"
                      placeholder="State"
                      value={shippingAddress.state}
                      onChange={(e) => setShippingAddress({ ...shippingAddress, state: e.target.value })}
                      className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-[11px] focus:outline-none focus:border-primary-500"
                    />
                    <input
                      type="text"
                      placeholder="Pincode"
                      value={shippingAddress.pincode}
                      onChange={(e) => setShippingAddress({ ...shippingAddress, pincode: e.target.value })}
                      className="col-span-2 bg-white border border-gray-200 rounded-xl px-3 py-2 text-[11px] focus:outline-none focus:border-primary-500"
                    />
                  </div>
                ) : (
                  shippingAddress.address ? (
                    <div className="text-[10px] text-gray-500 leading-tight">
                      <strong>{shippingAddress.name}</strong> ({shippingAddress.phone})<br/>
                      {shippingAddress.address}, {shippingAddress.city}, {shippingAddress.state} - {shippingAddress.pincode}
                    </div>
                  ) : (
                    <p className="text-[10px] text-red-500 font-semibold">Address not filled. Required for online checkout.</p>
                  )
                )}
              </div>

              {/* Promo Code Form */}
              <form onSubmit={handlePromoSubmit} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Promo Code (DECOR10)"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  className="flex-1 bg-accent-gray border border-gray-200 rounded-xl px-3 py-2 text-xs uppercase tracking-wider font-semibold focus:outline-none focus:border-primary-500"
                />
                <button
                  type="submit"
                  className="bg-accent-charcoal hover:bg-gray-800 text-white text-xs font-bold px-4 py-2 rounded-xl transition-colors"
                >
                  Apply
                </button>
              </form>
              {couponError && <p className="text-[10px] text-red-500 font-semibold">{couponError}</p>}
              {couponSuccess && <p className="text-[10px] text-emerald-600 font-semibold">{couponSuccess}</p>}

              {/* Pricing Summary */}
              <div className="space-y-2 border-b border-gray-100 pb-4 text-xs text-gray-500">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-semibold text-accent-charcoal">{formatPrice(subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>GST (18%)</span>
                  <span className="font-semibold text-accent-charcoal">{formatPrice(gst)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery Charge</span>
                  <span className="font-semibold text-accent-charcoal">
                    {deliveryCharge === 0 ? (
                      <span className="text-emerald-600 uppercase font-bold">Free</span>
                    ) : (
                      formatPrice(deliveryCharge)
                    )}
                  </span>
                </div>
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-primary-600 font-semibold">
                    <span>Discount ({couponCode})</span>
                    <span>-{formatPrice(couponDiscount)}</span>
                  </div>
                )}
              </div>

              {/* Grand Total */}
              <div className="flex justify-between items-center text-accent-charcoal py-1">
                <span className="font-bold text-sm">Grand Total</span>
                <span className="font-black text-lg text-primary-700">{formatPrice(grandTotal)}</span>
              </div>

              {/* Actions */}
              <div className="space-y-2 pt-2">
                <button
                  onClick={handleOnlinePayment}
                  disabled={isPaying}
                  className="w-full bg-accent-charcoal hover:bg-gray-800 text-white py-3 rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-md hover:shadow-lg transition-all font-bold text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CreditCard size={15} />
                  {isPaying ? "Processing..." : "Pay Securely Online"}
                </button>
                <a
                  href={generateWhatsAppMessage()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full btn-primary py-3 rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-md hover:shadow-lg transition-all"
                >
                  <Send size={15} />
                  Checkout via WhatsApp
                </a>
                <button
                  onClick={clearCart}
                  className="w-full text-center text-xs font-semibold text-gray-400 hover:text-red-500 py-1.5 transition-colors cursor-pointer"
                >
                  Clear Entire Cart
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CartDrawer;
