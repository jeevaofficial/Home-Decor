import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../../services/api";
import { Bell, CheckCheck, ExternalLink, ShoppingBag, FileText } from "lucide-react";
import { formatPrice } from "../../utils/formatPrice";

const AdminNotificationBell = () => {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const containerRef = useRef(null);
  const navigate = useNavigate();

  const fetchNotifications = async () => {
    try {
      const res = await API.get("/notifications?limit=15");
      setNotifications(res.data?.notifications || []);
      setUnreadCount(res.data?.unreadCount || 0);
    } catch {
      // Silent retry on next poll
    }
  };

  useEffect(() => {
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 25000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const handleMarkRead = async (id) => {
    try {
      const res = await API.put(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount(res.data?.unreadCount ?? Math.max(0, unreadCount - 1));
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await API.put("/notifications/read-all");
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const handleViewTarget = async (n) => {
    if (!n.isRead) await handleMarkRead(n._id);
    setOpen(false);
    if (n.orderId) {
      navigate(`/admin/orders?orderId=${n.orderId}`);
    } else if (n.quoteId) {
      navigate("/admin/quotes");
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          fetchNotifications();
        }}
        aria-label="Admin notifications"
        className="relative p-2.5 rounded-xl bg-gray-50 hover:bg-primary-50 text-gray-600 hover:text-primary-700 border border-gray-100 transition-colors"
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-primary-600 text-white text-[10px] font-black flex items-center justify-center border-2 border-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-gray-100 rounded-2xl shadow-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-gray-50/70">
            <div className="font-bold text-sm text-accent-charcoal">
              Notifications ({unreadCount} unread)
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-[11px] font-bold text-primary-700 hover:underline inline-flex items-center gap-1"
              >
                <CheckCheck size={13} /> Mark all read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-gray-100">
            {notifications.length > 0 ? (
              notifications.map((n) => (
                <div
                  key={n._id}
                  className={`p-4 space-y-2 transition-colors ${
                    n.isRead ? "bg-white" : "bg-primary-50/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {n.quoteId ? (
                        <FileText size={14} className="text-amber-600 flex-shrink-0" />
                      ) : (
                        <ShoppingBag size={14} className="text-primary-700 flex-shrink-0" />
                      )}
                      <span className="font-bold text-xs text-accent-charcoal">
                        {n.title}
                      </span>
                    </div>
                    {!n.isRead && (
                      <span className="w-2 h-2 rounded-full bg-primary-600 mt-1 flex-shrink-0" />
                    )}
                  </div>

                  <p className="text-xs text-gray-600 leading-relaxed">{n.message}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px]">
                    <div className="flex items-center gap-2 text-gray-400">
                      <span>{new Date(n.createdAt).toLocaleString("en-IN")}</span>
                      {n.paymentStatus && (
                        <span
                          className={`px-1.5 py-0.5 rounded font-bold uppercase border ${
                            n.paymentStatus === "Paid"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : n.paymentStatus === "Failed"
                              ? "bg-red-50 text-red-700 border-red-200"
                              : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}
                        >
                          {n.paymentStatus}
                        </span>
                      )}
                      {n.amount !== null && n.amount !== undefined && (
                        <span className="font-bold text-accent-charcoal">
                          {formatPrice(n.amount)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {!n.isRead && (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(n._id)}
                          className="font-bold text-gray-500 hover:text-accent-charcoal"
                        >
                          Mark read
                        </button>
                      )}
                      {(n.orderId || n.quoteId) && (
                        <button
                          type="button"
                          onClick={() => handleViewTarget(n)}
                          className="font-bold text-primary-700 hover:underline inline-flex items-center gap-0.5"
                        >
                          {n.orderId ? "View Order" : "View Quote"}
                          <ExternalLink size={10} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-xs text-gray-400">
                No notifications yet. New orders and quote requests will appear here.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminNotificationBell;
