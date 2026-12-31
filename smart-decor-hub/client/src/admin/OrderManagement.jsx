import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import API from "../services/api";
import Loader from "../components/Loader";
import { formatPrice } from "../utils/formatPrice";
import { Search, Eye, Filter, Calendar, Send, Save, MessageSquare, Truck, CheckCircle2, User, FileText } from "lucide-react";

const OrderManagement = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [updating, setUpdating] = useState(false);
  const [editStatus, setEditStatus] = useState("");
  const [editCarrier, setEditCarrier] = useState("");
  const [editTracking, setEditTracking] = useState("");

  const loadOrders = async () => {
    setLoading(true);
    try {
      const response = await API.get("/orders/all");
      setOrders(response.data || []);
    } catch (err) {
      setError("Failed to fetch dashboard orders.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = "Order Management Panel | Admin";
    loadOrders();
  }, []);

  useEffect(() => {
    const targetOrderId = searchParams.get("orderId");
    if (targetOrderId && orders.length > 0) {
      const match = orders.find(
        (o) => o._id === targetOrderId || o.id === targetOrderId
      );
      if (match) {
        openOrderModal(match);
        searchParams.delete("orderId");
        setSearchParams(searchParams, { replace: true });
      }
    }
  }, [searchParams, orders]);

  const openOrderModal = (order) => {
    setSelectedOrder(order);
    setEditStatus(order.status);
    setEditCarrier(order.carrier || "");
    setEditTracking(order.trackingNumber || "");
  };

  const closeOrderModal = () => {
    setSelectedOrder(null);
  };

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!selectedOrder) return;

    setUpdating(true);
    try {
      const response = await API.put(`/orders/${selectedOrder._id}/status`, {
        status: editStatus,
        carrier: editCarrier,
        trackingNumber: editTracking,
      });

      // Update state list
      setOrders(orders.map((o) => (o._id === selectedOrder._id ? { ...o, ...response.data } : o)));
      alert("Order fulfillment details updated successfully!");
      closeOrderModal();
    } catch (err) {
      alert("Failed to update order status.");
    } finally {
      setUpdating(false);
    }
  };

  const handleDownloadInvoice = async (orderId) => {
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
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert("Failed to download invoice PDF.");
    }
  };

  // WhatsApp Alert Generator helper
  const getWhatsAppAlertLink = (order, type) => {
    const name = order.shippingAddress?.name || order.user?.name || "Customer";
    const phone = order.shippingAddress?.phone || "";
    const id = order._id.toString().slice(-8).toUpperCase();
    const total = formatPrice(order.totalAmount);
    
    let text = "";
    if (type === "Confirmed") {
      text = `Hi ${name},\nYour showroom order *#${id}* of *${total}* is confirmed! We are packaging your items. Thank you for shopping with BEST HOME DECORS.`;
    } else if (type === "Shipped") {
      const carrier = editCarrier || order.carrier || "our logistics partner";
      const tracking = editTracking || order.trackingNumber || "N/A";
      text = `Hi ${name},\nYour order *#${id}* has been dispatched via *${carrier}*. \nTracking Code: *${tracking}*. We hope you enjoy it!`;
    } else if (type === "Delivered") {
      text = `Hi ${name},\nYour order *#${id}* has been successfully delivered. Thank you for choosing BEST HOME DECORS!`;
    }

    // Standard phone clean format (e.g. adding 91 prefix if India phone length is 10)
    let formattedPhone = phone.replace(/\D/g, "");
    if (formattedPhone.length === 10) {
      formattedPhone = "91" + formattedPhone;
    }

    return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(text)}`;
  };

  // Filters logic
  const filteredOrders = orders.filter((order) => {
    const matchesStatus = statusFilter === "All" || order.status === statusFilter;
    const searchString = search.toLowerCase();
    const matchesSearch =
      (order._id || "").toLowerCase().includes(searchString) ||
      (order.shippingAddress?.name || "").toLowerCase().includes(searchString) ||
      (order.shippingAddress?.phone || "").includes(searchString) ||
      (order.user?.name || "").toLowerCase().includes(searchString);
    
    return matchesStatus && matchesSearch;
  });

  if (loading) return <Loader fullPage />;

  return (
    <div className="p-4 sm:p-8 space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl font-bold text-accent-charcoal">Order Fulfillment</h1>
          <p className="text-xs text-gray-500 mt-0.5">Manage customer shipments, status tracking, invoices, and alerts.</p>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-4 rounded-xl">
          {error}
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row gap-4 bg-white p-4 border border-gray-100 rounded-2xl shadow-sm">
        <div className="flex-1 relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            type="text"
            placeholder="Search by Order ID, name, or phone number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-gray-50 border border-gray-100 rounded-xl pl-10 pr-4 py-2.5 text-xs focus:outline-none focus:border-primary-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="text-gray-400" size={16} />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-gray-50 border border-gray-100 rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:border-primary-500 font-semibold text-gray-600"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Packed">Packed</option>
            <option value="Shipped">Shipped</option>
            <option value="Delivered">Delivered</option>
            <option value="Cancelled">Cancelled</option>
            <option value="Returned">Returned</option>
          </select>
        </div>
      </div>

      {/* Orders Grid/List */}
      {filteredOrders.length > 0 ? (
        <div className="bg-white border border-gray-100 rounded-3xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-gray-50 bg-opacity-50 text-gray-500 uppercase tracking-wider font-bold border-b border-gray-100">
                  <th className="p-4">Order ID</th>
                  <th className="p-4">Date</th>
                  <th className="p-4">Customer</th>
                  <th className="p-4">Grand Total</th>
                  <th className="p-4">Payment</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredOrders.map((order) => (
                  <tr key={order._id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="p-4 font-bold text-accent-charcoal">
                      #{order._id.toString().slice(-8).toUpperCase()}
                    </td>
                    <td className="p-4 text-gray-500">
                      {new Date(order.createdAt).toLocaleDateString("en-IN")}
                    </td>
                    <td className="p-4">
                      <div className="font-semibold text-accent-charcoal">
                        {order.shippingAddress?.name || order.user?.name || "Customer"}
                      </div>
                      <div className="text-[10px] text-gray-400 font-semibold">
                        {order.shippingAddress?.phone || "—"}
                      </div>
                    </td>
                    <td className="p-4 font-black text-accent-charcoal">
                      {formatPrice(order.totalAmount)}
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold text-[9px] uppercase tracking-wide border ${
                          order.payment?.status === "Captured"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                            : order.payment?.status === "Failed" || order.payment?.status === "Refunded"
                            ? "bg-red-50 text-red-700 border-red-100"
                            : "bg-gray-50 text-gray-600 border-gray-200"
                        }`}
                      >
                        {order.payment?.status === "Captured"
                          ? "Paid"
                          : order.payment?.status || "Pending"}
                      </span>
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-bold text-[9px] uppercase tracking-wide border ${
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
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => openOrderModal(order)}
                        className="inline-flex items-center gap-1 bg-gray-50 hover:bg-primary-50 text-gray-600 hover:text-primary-700 font-bold px-3 py-1.5 rounded-xl border border-gray-100/80 transition-colors cursor-pointer"
                      >
                        <Eye size={12} /> View / Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="text-center py-16 bg-white rounded-3xl border border-gray-100 space-y-2">
          <Truck size={40} className="text-gray-300 mx-auto" />
          <p className="font-bold text-accent-charcoal">No Orders Found</p>
          <p className="text-xs text-gray-400">No client order submissions match your search settings.</p>
        </div>
      )}

      {/* View & Update Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 overflow-y-auto font-sans flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-accent-charcoal bg-opacity-40 backdrop-blur-sm" onClick={closeOrderModal} />

          <div className="relative bg-white w-full max-w-lg rounded-3xl shadow-2xl p-6 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto border border-gray-100">
            <div className="flex justify-between items-center border-b border-gray-100 pb-4">
              <h3 className="font-bold text-lg text-accent-charcoal">
                Fulfillment details: #{selectedOrder._id.toString().slice(-8).toUpperCase()}
              </h3>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleDownloadInvoice(selectedOrder._id)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-primary-700 hover:text-primary-800 border border-primary-100 bg-primary-50 px-3 py-1.5 rounded-xl"
                >
                  <FileText size={13} /> Invoice
                </button>
                <button onClick={closeOrderModal} className="text-gray-400 hover:text-gray-600 text-sm font-bold">
                  Close
                </button>
              </div>
            </div>

            {/* Customer Shipping Address details */}
            <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 text-xs space-y-2">
              <div className="font-bold text-accent-charcoal flex items-center gap-1.5">
                <User size={14} className="text-primary-700" /> Shipping Destination:
              </div>
              <p className="text-gray-600 leading-tight">
                <strong>Name:</strong> {selectedOrder.shippingAddress?.name || "—"} <br/>
                <strong>Phone:</strong> {selectedOrder.shippingAddress?.phone || "—"} <br/>
                {selectedOrder.shippingAddress?.email && (
                  <><strong>Email:</strong> {selectedOrder.shippingAddress.email} <br/></>
                )}
                <strong>Address:</strong> {selectedOrder.shippingAddress?.address || "—"}, {selectedOrder.shippingAddress?.city || ""}{selectedOrder.shippingAddress?.district ? `, ${selectedOrder.shippingAddress.district}` : ""}, {selectedOrder.shippingAddress?.state || ""} - {selectedOrder.shippingAddress?.pincode || ""}
                {selectedOrder.shippingAddress?.notes && (
                  <><br/><strong>Notes:</strong> {selectedOrder.shippingAddress.notes}</>
                )}
              </p>
            </div>

            {/* Purchased Items List */}
            <div className="space-y-2 text-xs border-b border-gray-100 pb-4">
              <h4 className="font-bold text-accent-charcoal">Items Summary:</h4>
              {selectedOrder.items.map((item, idx) => (
                <div key={idx} className="flex justify-between items-center text-gray-500">
                  <span>{item.name} x {item.quantity}</span>
                  <span className="font-bold text-accent-charcoal">{formatPrice(item.price * item.quantity)}</span>
                </div>
              ))}
            </div>

            {/* WhatsApp Trigger Panel */}
            <div className="space-y-2.5">
              <h4 className="font-bold text-xs text-accent-charcoal flex items-center gap-1.5">
                <MessageSquare size={14} className="text-emerald-600" /> Send Client WhatsApp Alert:
              </h4>
              <div className="flex flex-wrap gap-2">
                <a
                  href={getWhatsAppAlertLink(selectedOrder, "Confirmed")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10px] font-bold uppercase tracking-wider py-1.5 px-3 rounded-xl inline-flex items-center gap-1 transition-colors cursor-pointer border border-emerald-100"
                >
                  <Send size={10} /> Order Confirmed
                </a>
                <a
                  href={getWhatsAppAlertLink(selectedOrder, "Shipped")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10px] font-bold uppercase tracking-wider py-1.5 px-3 rounded-xl inline-flex items-center gap-1 transition-colors cursor-pointer border border-emerald-100"
                >
                  <Send size={10} /> Dispatched / Shipped
                </a>
                <a
                  href={getWhatsAppAlertLink(selectedOrder, "Delivered")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10px] font-bold uppercase tracking-wider py-1.5 px-3 rounded-xl inline-flex items-center gap-1 transition-colors cursor-pointer border border-emerald-100"
                >
                  <Send size={10} /> Delivered
                </a>
              </div>
            </div>

            {/* Status Edit Form */}
            <form onSubmit={handleUpdateStatus} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Fulfillment Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-primary-500 font-semibold"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Confirmed">Confirmed</option>
                    <option value="Packed">Packed</option>
                    <option value="Shipped">Shipped</option>
                    <option value="Delivered">Delivered</option>
                    <option value="Cancelled">Cancelled</option>
                    <option value="Returned">Returned</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Logistics Carrier</label>
                  <input
                    type="text"
                    placeholder="e.g. Delhivery"
                    value={editCarrier}
                    onChange={(e) => setEditCarrier(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-primary-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Tracking Code</label>
                  <input
                    type="text"
                    placeholder="e.g. DL12345"
                    value={editTracking}
                    onChange={(e) => setEditTracking(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-primary-500"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={updating}
                  className="w-full btn-primary py-3 rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <Save size={14} />
                  {updating ? "Saving Details..." : "Save Fulfillment Status"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrderManagement;
