import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import API from "../services/api";
import Loader from "../components/Loader";
import { formatPrice } from "../utils/formatPrice";
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  ShoppingBag,
  FileText,
  ArrowRight,
} from "lucide-react";

const OrderSuccess = () => {
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Order Confirmation | BEST HOME DECORS";
    API.get(`/orders/${orderId}`)
      .then((res) => setOrder(res.data))
      .catch((err) =>
        setError(err.response?.data?.message || "Unable to load order details.")
      )
      .finally(() => setLoading(false));
  }, [orderId]);

  if (loading) return <Loader fullPage />;

  if (error || !order) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <AlertCircle size={44} className="text-red-500 mx-auto" />
        <h1 className="text-xl font-bold text-accent-charcoal">
          Order Not Available
        </h1>
        <p className="text-sm text-gray-500">{error || "Order not found."}</p>
        <Link to="/orders" className="btn-primary inline-block text-sm px-6 py-2.5">
          View My Orders
        </Link>
      </div>
    );
  }

  const rawPaymentStatus = order.payment?.status || "Pending";
  const paymentDisplay = rawPaymentStatus === "Captured" ? "Paid" : rawPaymentStatus;
  const isPaid = paymentDisplay === "Paid";
  const shortId = (order._id || order.id).toString().slice(-8).toUpperCase();

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div className="bg-white border border-gray-100 rounded-3xl shadow-sm p-6 sm:p-10 space-y-8">
        <div className="text-center space-y-3">
          {isPaid ? (
            <CheckCircle2 size={56} className="text-emerald-500 mx-auto" />
          ) : paymentDisplay === "Failed" ? (
            <AlertCircle size={56} className="text-red-500 mx-auto" />
          ) : (
            <Clock size={56} className="text-amber-500 mx-auto" />
          )}

          <h1 className="text-2xl sm:text-3xl font-bold text-accent-charcoal">
            {isPaid
              ? "Order Confirmed!"
              : paymentDisplay === "Failed"
              ? "Payment Failed"
              : "Order Placed — Payment Pending"}
          </h1>
          <p className="text-sm text-gray-500">
            Order Reference: <strong className="text-accent-charcoal">#{shortId}</strong>
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-gray-50 rounded-2xl p-5 border border-gray-100 text-xs">
          <div>
            <span className="text-gray-400 uppercase font-bold block">Total Amount</span>
            <span className="text-lg font-black text-primary-700">
              {formatPrice(order.totalAmount)}
            </span>
          </div>
          <div>
            <span className="text-gray-400 uppercase font-bold block">Payment Status</span>
            <span
              className={`inline-block mt-1 px-2.5 py-0.5 rounded-full font-bold uppercase border ${
                isPaid
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : paymentDisplay === "Failed"
                  ? "bg-red-50 text-red-700 border-red-200"
                  : "bg-amber-50 text-amber-700 border-amber-200"
              }`}
            >
              {paymentDisplay}
            </span>
          </div>
          <div>
            <span className="text-gray-400 uppercase font-bold block">Order Status</span>
            <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full font-bold uppercase bg-primary-50 text-primary-700 border border-primary-100">
              {order.status}
            </span>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="font-bold text-sm text-accent-charcoal flex items-center gap-2">
            <ShoppingBag size={16} className="text-primary-700" />
            Purchased Products
          </h2>
          <div className="divide-y divide-gray-100 border border-gray-100 rounded-2xl overflow-hidden">
            {order.items.map((item, idx) => (
              <div
                key={item._id || idx}
                className="flex justify-between items-center p-4 text-sm bg-white"
              >
                <div>
                  <div className="font-semibold text-accent-charcoal">{item.name}</div>
                  <div className="text-xs text-gray-500">
                    Qty: {item.quantity} × {formatPrice(item.price)}
                  </div>
                </div>
                <div className="font-bold text-accent-charcoal">
                  {formatPrice(item.price * item.quantity)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            to="/orders"
            className="btn-primary text-sm px-6 py-3 inline-flex items-center gap-2"
          >
            <FileText size={16} /> View My Orders
          </Link>
          <Link
            to="/products"
            className="btn-outline text-sm px-6 py-3 inline-flex items-center gap-2"
          >
            Continue Shopping <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </div>
  );
};

export default OrderSuccess;
