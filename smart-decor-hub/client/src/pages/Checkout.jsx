import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../services/api";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { formatPrice } from "../utils/formatPrice";
import {
  ArrowLeft,
  ShieldCheck,
  CreditCard,
  ShoppingBag,
  AlertCircle,
  CheckCircle2,
  Lock,
  Send,
} from "lucide-react";
import { BUSINESS } from "../constants/business";

const loadRazorpayScript = () =>
  new Promise((resolve) => {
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

const Checkout = () => {
  const {
    cartItems,
    subtotal,
    gst,
    deliveryCharge,
    couponCode,
    couponDiscount,
    couponSuccess,
    couponError,
    applyCoupon,
    grandTotal,
    clearCart,
    closeCart,
  } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState("form"); // form | review
  const [promoInput, setPromoInput] = useState(couponCode || "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [pendingRetryOrder, setPendingRetryOrder] = useState(null);
  const [availableOffers, setAvailableOffers] = useState([]);
  const [selectedOfferId, setSelectedOfferId] = useState("");
  const [offerCheck, setOfferCheck] = useState(null);
  const [offerError, setOfferError] = useState("");
  const [paymentConfig, setPaymentConfig] = useState(null);

  const [form, setForm] = useState({
    name: user?.name || "",
    phone: "",
    email: user?.email || "",
    address: "",
    city: "",
    district: "",
    state: "Tamil Nadu",
    pincode: "",
    notes: "",
  });

  useEffect(() => {
    document.title = `Checkout | ${BUSINESS.name}`;
    closeCart();
    API.get("/offers/active")
      .then((res) => setAvailableOffers(Array.isArray(res.data) ? res.data : []))
      .catch(() => setAvailableOffers([]));
    API.get("/payment/config")
      .then((res) => setPaymentConfig(res.data || null))
      .catch(() => setPaymentConfig(null));
  }, []);

  const handleApplyOffer = async (offerId) => {
    setSelectedOfferId(offerId);
    setOfferError("");
    setOfferCheck(null);
    if (!offerId) return;

    try {
      const items = cartItems
        .filter((item) => item.product)
        .map((item) => ({
          productId: item.product._id || item.product.id,
          quantity: item.quantity,
        }));
      const res = await API.post("/offers/validate", { offerId, items });
      if (res.data?.eligible) {
        setOfferCheck(res.data);
      } else {
        setOfferError(res.data?.reason || "Offer is not eligible for your cart.");
      }
    } catch (err) {
      setOfferError(err.response?.data?.message || "Could not validate offer.");
    }
  };

  const activeDiscount = offerCheck?.eligible ? Number(offerCheck.discount || 0) : couponDiscount;
  const effectiveGrandTotal = Math.max(0, Math.round(subtotal + gst + deliveryCharge - activeDiscount));

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        name: prev.name || user.name || "",
        email: prev.email || user.email || "",
      }));
    }
  }, [user]);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleReview = (e) => {
    e.preventDefault();
    setError("");
    if (
      !form.name.trim() ||
      !form.phone.trim() ||
      !form.email.trim() ||
      !form.address.trim() ||
      !form.city.trim() ||
      !form.district.trim() ||
      !form.pincode.trim()
    ) {
      setError("Please fill in all required delivery fields.");
      return;
    }
    if (!/^[0-9]{6}$/.test(form.pincode.trim())) {
      setError("Please enter a valid 6-digit PIN code.");
      return;
    }
    setStep("review");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openRazorpayCheckout = async ({ orderId, amount, currency, keyId, dbOrderId }) => {
    const loaded = await loadRazorpayScript();
    if (!loaded) {
      setError("Failed to load Razorpay payment gateway. Check your internet connection.");
      setSubmitting(false);
      return;
    }

    // Always use the matching public Key ID returned by the backend (never a placeholder fallback)
    const key = keyId || import.meta.env.VITE_RAZORPAY_KEY_ID || "";
    if (!key) {
      setError("Razorpay Key ID is not configured. Please contact the store owner.");
      setSubmitting(false);
      return;
    }

    const options = {
      key,
      amount,
      currency,
      name: BUSINESS.name,
      description: "Order Payment",
      order_id: orderId,
      prefill: {
        name: form.name.trim(),
        email: form.email.trim(),
        contact: form.phone.trim(),
      },
      handler: async (response) => {
        try {
          await API.post("/payment/verify", {
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });
          await clearCart();
          navigate(`/order-success/${dbOrderId}`);
        } catch (verifyErr) {
          setError(
            verifyErr.response?.data?.message ||
              "Payment verification failed. Your order is saved as pending — you can retry safely from Orders."
          );
          navigate(`/order-success/${dbOrderId}`);
        } finally {
          setSubmitting(false);
        }
      },
      modal: {
        ondismiss: () => {
          setSubmitting(false);
          setPendingRetryOrder({ orderId, amount, currency, keyId, dbOrderId });
          setError(
            "Payment was cancelled before completion. You can safely retry payment below without creating a duplicate order."
          );
        },
      },
      theme: {
        color: "#991B1B",
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.on("payment.failed", (resp) => {
      setSubmitting(false);
      setPendingRetryOrder({ orderId, amount, currency, keyId, dbOrderId });
      setError(
        resp.error?.description ||
          "Payment failed. Your order is saved safely — retry payment below or view it in Orders."
      );
    });
    rzp.open();
  };

  const handlePayNow = async () => {
    if (submitting) return;
    if (!user) {
      navigate("/admin/login?next=/checkout");
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      // Reuse the pending order if user is retrying after a failed/cancelled attempt
      if (pendingRetryOrder) {
        await openRazorpayCheckout(pendingRetryOrder);
        return;
      }

      const orderRes = await API.post("/payment/order", {
        offerId: offerCheck?.eligible ? selectedOfferId : undefined,
        couponCode: offerCheck?.eligible ? undefined : couponCode || undefined,
        shippingAddress: {
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          address: form.address.trim(),
          city: form.city.trim(),
          district: form.district.trim(),
          state: form.state.trim() || "Tamil Nadu",
          pincode: form.pincode.trim(),
          notes: form.notes.trim(),
        },
      });

      const data = orderRes.data;
      setPendingRetryOrder(data);
      await openRazorpayCheckout(data);
    } catch (err) {
      setSubmitting(false);
      setError(
        err.response?.data?.message ||
          "Could not initiate payment. Please check your cart stock and try again."
      );
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-5">
        <div className="w-16 h-16 rounded-full bg-primary-50 text-primary-700 flex items-center justify-center mx-auto">
          <ShoppingBag size={28} />
        </div>
        <h1 className="text-2xl font-bold text-accent-charcoal">Your cart is empty</h1>
        <p className="text-sm text-gray-500">
          Add products from our collection to proceed with checkout.
        </p>
        <Link to="/products" className="btn-primary inline-block text-sm px-8 py-3">
          Browse Products
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-5">
        <div className="space-y-1">
          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-primary-700 uppercase tracking-wider"
          >
            <ArrowLeft size={14} /> Continue Shopping
          </Link>
          <h1 className="font-bold text-2xl sm:text-3xl text-accent-charcoal">
            Checkout & Booking
          </h1>
        </div>

        <div className="flex items-center gap-2 text-xs font-bold">
          <span
            className={`px-3 py-1.5 rounded-full ${
              step === "form"
                ? "bg-primary-700 text-white"
                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
            }`}
          >
            1. Delivery Details
          </span>
          <span className="text-gray-300">→</span>
          <span
            className={`px-3 py-1.5 rounded-full ${
              step === "review"
                ? "bg-primary-700 text-white"
                : "bg-gray-100 text-gray-400"
            }`}
          >
            2. Review & Pay
          </span>
        </div>
      </div>

      {!user && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2 text-amber-800">
            <Lock size={16} className="flex-shrink-0" />
            <span>Please log in to complete online payment and track your orders.</span>
          </div>
          <Link
            to="/admin/login"
            className="btn-primary text-xs py-2 px-5 whitespace-nowrap self-start sm:self-auto"
          >
            Login / Continue
          </Link>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-4 rounded-2xl flex items-start gap-2.5">
          <AlertCircle size={18} className="flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p>{error}</p>
            {pendingRetryOrder?.dbOrderId && (
              <Link
                to={`/order-success/${pendingRetryOrder.dbOrderId}`}
                className="text-xs font-bold underline"
              >
                View pending order details →
              </Link>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-start">
        {/* Left column: Form or Review */}
        <div className="lg:col-span-3 space-y-6">
          {step === "form" ? (
            <form
              onSubmit={handleReview}
              className="bg-white border border-gray-100 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5"
            >
              <h2 className="font-bold text-lg text-accent-charcoal">
                Delivery Information
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    required
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Full name"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    required
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="+91 XXXXX XXXXX"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Email Address *
                </label>
                <input
                  type="email"
                  name="email"
                  required
                  value={form.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Delivery Address *
                </label>
                <textarea
                  name="address"
                  required
                  rows="2"
                  value={form.address}
                  onChange={handleChange}
                  placeholder="House/Flat No., Street, Landmark"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    City *
                  </label>
                  <input
                    type="text"
                    name="city"
                    required
                    value={form.city}
                    onChange={handleChange}
                    placeholder="e.g. Hosur"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    District *
                  </label>
                  <input
                    type="text"
                    name="district"
                    required
                    value={form.district}
                    onChange={handleChange}
                    placeholder="e.g. Krishnagiri"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    State *
                  </label>
                  <input
                    type="text"
                    name="state"
                    required
                    value={form.state}
                    onChange={handleChange}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    PIN Code *
                  </label>
                  <input
                    type="text"
                    name="pincode"
                    required
                    maxLength={6}
                    value={form.pincode}
                    onChange={handleChange}
                    placeholder="635109"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Order Notes (Optional)
                </label>
                <textarea
                  name="notes"
                  rows="2"
                  value={form.notes}
                  onChange={handleChange}
                  placeholder="Preferred installation time, color preference, delivery instructions..."
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full btn-primary py-3.5 text-sm font-bold flex items-center justify-center gap-2"
              >
                <CheckCircle2 size={16} />
                Review Order
              </button>
            </form>
          ) : (
            <div className="bg-white border border-gray-100 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="font-bold text-lg text-accent-charcoal">
                  Review Your Order
                </h2>
                <button
                  type="button"
                  onClick={() => setStep("form")}
                  className="text-xs font-bold text-primary-700 hover:underline"
                >
                  Edit Details
                </button>
              </div>

              <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 text-sm space-y-1">
                <div className="font-bold text-accent-charcoal">{form.name}</div>
                <div className="text-gray-600">
                  {form.phone} • {form.email}
                </div>
                <div className="text-gray-600">
                  {form.address}, {form.city}, {form.district}, {form.state} -{" "}
                  {form.pincode}
                </div>
                {form.notes && (
                  <div className="text-xs text-gray-500 pt-1 italic">
                    Notes: {form.notes}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                {paymentConfig && !paymentConfig.configured && (
                  <div className="bg-amber-50 border border-amber-200 text-amber-900 text-xs p-3.5 rounded-2xl">
                    Online payment is not yet configured on this server (Razorpay test keys missing).
                    You can also place your order via WhatsApp until merchant keys are added.
                  </div>
                )}

                <button
                  type="button"
                  onClick={handlePayNow}
                  disabled={submitting || !user || (paymentConfig && !paymentConfig.configured)}
                  className="w-full bg-primary-700 hover:bg-primary-800 text-white py-3.5 rounded-full font-bold text-sm flex items-center justify-center gap-2 shadow-md disabled:opacity-60 transition-all"
                >
                  <CreditCard size={18} />
                  {submitting
                    ? "Opening Razorpay..."
                    : pendingRetryOrder
                    ? `Retry Payment (${formatPrice(effectiveGrandTotal)})`
                    : `Pay Securely with Razorpay (${formatPrice(effectiveGrandTotal)})`}
                </button>

                <p className="text-[11px] text-gray-400 text-center flex items-center justify-center gap-1.5">
                  <ShieldCheck size={14} className="text-emerald-600" />
                  Secured by Razorpay — prices are verified server-side.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right column: Order Summary */}
        <aside className="lg:col-span-2 bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-5 lg:sticky lg:top-24">
          <h3 className="font-bold text-base text-accent-charcoal">
            Order Summary ({cartItems.reduce((s, i) => s + i.quantity, 0)} items)
          </h3>

          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {cartItems.map((item) => {
              if (!item.product) return null;
              const disc = item.product.discount || 0;
              const unit = item.product.price * (1 - disc / 100);
              return (
                <div
                  key={item.product._id}
                  className="flex gap-3 items-center border-b border-gray-50 pb-3 last:border-0"
                >
                  <div className="w-12 h-12 rounded-xl overflow-hidden bg-gray-50 border border-gray-100 flex-shrink-0">
                    {item.product.image ? (
                      <img
                        src={item.product.image}
                        alt={item.product.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[9px] font-bold text-gray-400">
                        N/A
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-accent-charcoal truncate">
                      {item.product.name}
                    </div>
                    <div className="text-[11px] text-gray-500">
                      {item.quantity} × {formatPrice(unit)}
                    </div>
                  </div>
                  <div className="text-xs font-bold text-accent-charcoal">
                    {formatPrice(unit * item.quantity)}
                  </div>
                </div>
              );
            })}
          </div>

          {availableOffers.length > 0 && (
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500 block">
                Apply Exclusive Offer (No stacking)
              </label>
              <select
                value={selectedOfferId}
                onChange={(e) => handleApplyOffer(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-primary-500"
              >
                <option value="">No offer selected</option>
                {availableOffers.map((o) => (
                  <option key={o._id} value={o._id}>
                    {o.title} (
                    {o.discountType === "PERCENTAGE"
                      ? `${o.discountValue}% OFF`
                      : `Rs. ${o.discountValue} OFF`}
                    )
                  </option>
                ))}
              </select>
              {offerError && (
                <p className="text-[11px] text-red-500 font-semibold">{offerError}</p>
              )}
              {offerCheck?.eligible && (
                <p className="text-[11px] text-emerald-600 font-semibold">
                  Offer applied! Saving {formatPrice(offerCheck.discount)} (server verified).
                </p>
              )}
            </div>
          )}

          {!offerCheck?.eligible && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  applyCoupon(promoInput);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  placeholder="Coupon (DECOR10)"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs uppercase font-semibold focus:outline-none focus:border-primary-500"
                />
                <button
                  type="submit"
                  className="bg-accent-charcoal hover:bg-gray-800 text-white text-xs font-bold px-4 py-2 rounded-xl"
                >
                  Apply
                </button>
              </form>
              {couponError && (
                <p className="text-[11px] text-red-500 font-semibold">{couponError}</p>
              )}
              {couponSuccess && (
                <p className="text-[11px] text-emerald-600 font-semibold">
                  {couponSuccess}
                </p>
              )}
            </>
          )}

          <div className="space-y-2 text-xs text-gray-600 border-t border-b border-gray-100 py-4">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-semibold text-accent-charcoal">
                {formatPrice(subtotal)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>GST (18%)</span>
              <span className="font-semibold text-accent-charcoal">
                {formatPrice(gst)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Delivery</span>
              <span className="font-semibold text-emerald-600">
                {deliveryCharge === 0 ? "FREE" : formatPrice(deliveryCharge)}
              </span>
            </div>
            {activeDiscount > 0 && (
              <div className="flex justify-between text-primary-700 font-semibold">
                <span>
                  {offerCheck?.eligible ? `Offer (${offerCheck.offer?.title})` : `Discount (${couponCode})`}
                </span>
                <span>-{formatPrice(activeDiscount)}</span>
              </div>
            )}
          </div>

          <div className="flex justify-between items-center">
            <span className="font-bold text-sm text-accent-charcoal">
              Final Amount
            </span>
            <span className="font-black text-xl text-primary-700">
              {formatPrice(effectiveGrandTotal)}
            </span>
          </div>

          <a
            href={`https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(
              `Hi BEST HOME DECORS, I have a question about my checkout order totaling ${formatPrice(effectiveGrandTotal)}.`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 py-2.5 rounded-xl transition-colors"
          >
            <Send size={13} /> Need Help? WhatsApp Us
          </a>
        </aside>
      </div>
    </div>
  );
};

export default Checkout;
