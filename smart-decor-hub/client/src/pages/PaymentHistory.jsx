import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import API from "../services/api";
import Loader from "../components/Loader";
import { formatPrice } from "../utils/formatPrice";
import { ShoppingBag, ArrowLeft, Calendar, FileText, Send, Truck, AlertCircle } from "lucide-react";

const PaymentHistory = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isDownloading, setIsDownloading] = useState({});

  const loadOrders = async () => {
    setLoading(true);
    try {
      const response = await API.get("/orders/my-orders");
      setOrders(response.data || []);
    } catch (err) {
      setError("Failed to fetch order history.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = "Order Tracking & History | BEST HOME DECORS";
    loadOrders();
  }, []);

  // Securely download invoice PDF using token authorization
  const handleDownloadInvoice = async (orderId) => {
    setIsDownloading((prev) => ({ ...prev, [orderId]: true }));
    try {
      const response = await API.get(`/orders/${orderId}/invoice`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `invoice_${orderId.slice(-6).toUpperCase()}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
    } catch (err) {
      console.error("Invoice download failed:", err);
      alert("Failed to download invoice PDF.");
    } finally {
      setIsDownloading((prev) => ({ ...prev, [orderId]: false }));
    }
  };

  // Helper to load Razorpay checkout script dynamically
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

  // Retry payment safely via backend without creating duplicate orders
  const handleRetryPayment = async (order) => {
    const resScript = await loadRazorpayScript();
    if (!resScript) {
      alert("Failed to load payment gateway script. Check internet connection.");
      return;
    }

    try {
      const retryRes = await API.post(`/payment/retry/${order._id}`);
      const { orderId, amount, currency, keyId } = retryRes.data;
      const key = keyId || import.meta.env.VITE_RAZORPAY_KEY_ID || "";
      if (!key) {
        alert("Online payment is not configured on the server yet.");
        return;
      }

      const options = {
        key,
        amount,
        currency,
        name: "BEST HOME DECORS",
        description: "Retry Order Payment",
        order_id: orderId,
        handler: async function (response) {
          try {
            await API.post("/payment/verify", {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            alert("Payment successful!");
            loadOrders();
          } catch (verifyErr) {
            alert("Payment verification failed.");
            loadOrders();
          }
        },
        theme: {
          color: "#991B1B",
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to re-initialize checkout.");
    }
  };

  // Order status progression steps
  const statusSteps = [
    { label: "Confirmed", key: "Confirmed" },
    { label: "Packed", key: "Packed" },
    { label: "Shipped", key: "Shipped" },
    { label: "Delivered", key: "Delivered" },
  ];

  const getStepIndex = (status) => {
    return statusSteps.findIndex((step) => step.key === status);
  };

  if (loading) return <Loader fullPage />;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8 font-sans">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-gray-100 pb-6">
        <div className="space-y-1">
          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-primary-700 uppercase tracking-wider"
          >
            <ArrowLeft size={14} /> Back to Catalog
          </Link>
          <h1 className="font-bold text-2xl sm:text-3xl text-accent-charcoal">Your Order Tracking</h1>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-4 rounded-2xl flex items-center gap-2">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {orders.length > 0 ? (
        <div className="space-y-6">
          {orders.map((order) => {
            const currentIdx = getStepIndex(order.status);
            const isStandardFlow = currentIdx > -1;

            return (
              <div
                key={order._id}
                className="bg-white border border-gray-100 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6"
              >
                {/* Header */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-gray-100 pb-4">
                  <div className="space-y-1">
                    <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                      Order Reference: #{order._id.toString().slice(-8).toUpperCase()}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <Calendar size={14} />
                      <span>
                        {new Date(order.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Status Badge */}
                    <span
                      className={`px-3 py-1 rounded-full font-bold text-[10px] uppercase tracking-wide border ${
                        order.status === "Delivered"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                          : order.status === "Pending"
                          ? "bg-yellow-50 text-yellow-700 border-yellow-100"
                          : order.status === "Cancelled" || order.status === "Returned"
                          ? "bg-red-50 text-red-700 border-red-100"
                          : "bg-primary-50 text-primary-700 border-primary-100"
                      }`}
                    >
                      {order.status}
                    </span>

                    <span
                      className={`px-3 py-1 rounded-full font-bold text-[10px] uppercase tracking-wide border ${
                        order.payment?.status === "Captured"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                          : order.payment?.status === "Failed"
                          ? "bg-red-50 text-red-700 border-red-100"
                          : "bg-gray-50 text-gray-600 border-gray-200"
                      }`}
                    >
                      Payment: {order.payment?.status === "Captured" ? "Paid" : order.payment?.status || "Pending"}
                    </span>

                    {/* PDF Invoice Button */}
                    {order.status !== "Pending" && (
                      <button
                        onClick={() => handleDownloadInvoice(order._id)}
                        disabled={isDownloading[order._id]}
                        className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-gray-500 hover:text-primary-700 border border-gray-200 py-1.5 px-3 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <FileText size={12} />
                        {isDownloading[order._id] ? "Downloading..." : "Invoice"}
                      </button>
                    )}

                    {order.status === "Pending" && (
                      <button
                        onClick={() => handleRetryPayment(order)}
                        className="bg-primary-600 hover:bg-primary-700 text-white font-bold text-[10px] uppercase tracking-wider px-3.5 py-1.5 rounded-xl shadow-sm transition-colors cursor-pointer"
                      >
                        Retry Payment
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress bar timeline */}
                {isStandardFlow && (
                  <div className="py-4 px-2">
                    <div className="relative flex items-center justify-between w-full">
                      {/* Connecting Line */}
                      <div className="absolute left-0 right-0 h-0.5 bg-gray-100 z-0 top-1/2 -translate-y-1/2" />
                      <div
                        className="absolute left-0 h-0.5 bg-primary-600 z-0 top-1/2 -translate-y-1/2 transition-all duration-500"
                        style={{
                          width: `${(currentIdx / (statusSteps.length - 1)) * 100}%`,
                        }}
                      />

                      {statusSteps.map((step, idx) => {
                        const isCompleted = idx <= currentIdx;
                        const isActive = idx === currentIdx;

                        return (
                          <div key={idx} className="relative z-10 flex flex-col items-center">
                            <div
                              className={`w-6 h-6 rounded-full flex items-center justify-center border-2 text-[10px] font-bold transition-all ${
                                isCompleted
                                  ? "bg-primary-600 border-primary-600 text-white shadow-sm"
                                  : "bg-white border-gray-200 text-gray-400"
                              } ${isActive ? "ring-4 ring-primary-100" : ""}`}
                            >
                              {idx + 1}
                            </div>
                            <span
                              className={`text-[9px] font-bold uppercase tracking-wider mt-2 block ${
                                isCompleted ? "text-primary-700 font-black" : "text-gray-400"
                              }`}
                            >
                              {step.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Logistic info */}
                {order.status === "Shipped" && order.trackingNumber && (
                  <div className="bg-primary-50 bg-opacity-30 border border-primary-100/50 rounded-2xl p-4 flex gap-3 text-xs text-primary-800">
                    <Truck className="flex-shrink-0 text-primary-600" size={18} />
                    <div className="space-y-0.5">
                      <span className="font-bold">Shipment Dispatched</span>
                      <p className="text-primary-700/80">
                        Carrier: <strong>{order.carrier || "Courier Service"}</strong> | Tracking Code:{" "}
                        <strong>{order.trackingNumber}</strong>
                      </p>
                    </div>
                  </div>
                )}

                {/* Order Details Body */}
                <div className="space-y-3 bg-gray-50 bg-opacity-40 p-4 rounded-2xl border border-gray-100/50">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center text-xs">
                      <div className="space-y-0.5">
                        <span className="font-semibold text-accent-charcoal">{item.name}</span>
                        <span className="text-gray-400 block">Quantity: {item.quantity}</span>
                      </div>
                      <span className="font-bold text-accent-charcoal">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Total amount & Shipping details */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 text-xs text-gray-500 pt-2">
                  <div className="space-y-1">
                    <span className="font-bold text-accent-charcoal">Shipping Address:</span>
                    <p className="leading-tight text-gray-400">
                      {order.shippingAddress.name} ({order.shippingAddress.phone})<br />
                      {order.shippingAddress.address}, {order.shippingAddress.city},{" "}
                      {order.shippingAddress.state} - {order.shippingAddress.pincode}
                    </p>
                  </div>
                  <div className="flex items-baseline gap-2 self-end">
                    <span className="font-semibold">Grand Total:</span>
                    <span className="font-black text-lg text-primary-700">
                      {formatPrice(order.totalAmount)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-gray-200 space-y-4">
          <ShoppingBag size={48} className="text-gray-300 mx-auto" />
          <div>
            <h3 className="font-bold text-lg text-accent-charcoal">No Orders Found</h3>
            <p className="text-gray-500 text-sm mt-1">
              You haven't placed any showroom orders online yet.
            </p>
          </div>
          <Link to="/products" className="btn-primary text-xs py-2.5 px-6 rounded-full inline-block">
            Start Shopping
          </Link>
        </div>
      )}
    </div>
  );
};

export default PaymentHistory;
