import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import productService from "../services/productService";
import Loader from "../components/Loader";
import { formatPrice } from "../utils/formatPrice";
import {
  Package,
  Layers,
  TrendingUp,
  ClipboardList,
  User,
  ShoppingBag,
  CreditCard,
  AlertTriangle,
  ArrowRight,
  TrendingDown,
} from "lucide-react";

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Admin Dashboard | BEST HOME DECORS";
    productService
      .getDashboardStats()
      .then(setStats)
      .catch((err) => {
        console.error(err);
        setError("Failed to fetch dashboard metrics. Please check server connection.");
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader fullPage />;

  const summaryCards = [
    {
      title: "Total Revenue",
      value: formatPrice(stats?.totalRevenue || 0),
      icon: CreditCard,
      link: "/admin/orders",
      color: "text-emerald-600 bg-emerald-50 border-emerald-100",
    },
    {
      title: "Fulfillment Orders",
      value: stats?.totalOrders || 0,
      icon: ShoppingBag,
      link: "/admin/orders",
      color: "text-blue-600 bg-blue-50 border-blue-100",
    },
    {
      title: "Active Customers",
      value: stats?.totalCustomers || 0,
      icon: User,
      link: "/admin/customers",
      color: "text-purple-600 bg-purple-50 border-purple-100",
    },
    {
      title: "Product Inventory",
      value: stats?.totalProducts || 0,
      icon: Package,
      link: "/admin/products",
      color: "text-amber-600 bg-amber-50 border-amber-100",
    },
    {
      title: "Categories",
      value: stats?.totalCategories || 0,
      icon: Layers,
      link: "/admin/categories",
      color: "text-indigo-600 bg-indigo-50 border-indigo-100",
    },
    {
      title: "Pending Orders",
      value: stats?.pendingOrders || 0,
      icon: ClipboardList,
      link: "/admin/orders",
      color: "text-rose-600 bg-rose-50 border-rose-100",
    },
  ];

  // Helper to get max revenue value for scaling chart bars
  const maxChartRevenue = stats?.revenueChartData?.reduce((max, d) => Math.max(max, d.revenue), 1) || 1;

  return (
    <div className="p-4 sm:p-8 space-y-6 sm:space-y-8 font-sans">
      <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
        <h1 className="font-bold text-2xl text-accent-charcoal">Fulfillment Hub</h1>
        <p className="text-gray-500 text-xs mt-1">BEST HOME DECORS — Showroom Metrics & Logistics Overview</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-4 rounded-2xl font-semibold">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              to={card.link}
              className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow flex items-center gap-4"
            >
              <div className={`p-3.5 rounded-2xl border ${card.color}`}>
                <Icon size={22} />
              </div>
              <div>
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">{card.title}</span>
                <span className="text-xl sm:text-2xl font-black text-accent-charcoal leading-none block mt-1">
                  {card.value}
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Revenue Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Trend Bar Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4 flex flex-col justify-between">
          <h3 className="font-bold text-sm text-accent-charcoal flex items-center gap-2 border-b border-gray-50 pb-3">
            <TrendingUp size={16} className="text-primary-700" />
            Revenue Trend (Last 7 Days)
          </h3>
          
          {stats?.revenueChartData?.length > 0 ? (
            <div className="flex justify-between items-end gap-3 h-52 pt-4">
              {stats.revenueChartData.map((d) => {
                const heightPercent = (d.revenue / maxChartRevenue) * 100;
                return (
                  <div key={d._id} className="flex-1 flex flex-col items-center group relative h-full justify-end">
                    {/* Tooltip */}
                    <div className="absolute bottom-full mb-1 opacity-0 group-hover:opacity-100 transition-opacity bg-accent-charcoal text-white text-[9px] font-bold px-2 py-1 rounded shadow-lg z-20 pointer-events-none block whitespace-nowrap">
                      {formatPrice(d.revenue)} ({d.ordersCount} orders)
                    </div>
                    {/* Bar */}
                    <div
                      style={{ height: `${Math.max(heightPercent, 4)}%` }}
                      className="w-full bg-primary-700 hover:bg-primary-800 rounded-t-lg transition-all cursor-pointer shadow-sm"
                    />
                    {/* Label */}
                    <span className="text-[9px] text-gray-400 font-bold mt-2 block leading-none">
                      {new Date(d._id).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="h-52 flex items-center justify-center text-gray-400 text-xs">
              No revenue captured in the last 7 days.
            </div>
          )}
        </div>

        {/* Low Stock Warning Panel */}
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
          <h3 className="font-bold text-sm text-accent-charcoal flex items-center gap-2 border-b border-gray-50 pb-3">
            <AlertTriangle size={16} className="text-red-500" />
            Low Stock Alerts
          </h3>
          <div className="space-y-3.5">
            {stats?.lowStockProducts?.length > 0 ? (
              stats.lowStockProducts.map((p) => (
                <div key={p._id} className="flex items-center justify-between border-b border-gray-50 pb-2.5 last:border-0 last:pb-0">
                  <div className="min-w-0">
                    <h5 className="font-bold text-xs text-accent-charcoal truncate">{p.name}</h5>
                    <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider block mt-0.5">SKU: {p.sku || "N/A"}</span>
                  </div>
                  <span className="bg-red-50 text-red-700 border border-red-100 px-2.5 py-0.5 rounded-full text-[10px] font-black">
                    {p.stock} left
                  </span>
                </div>
              ))
            ) : (
              <p className="text-gray-400 text-xs text-center py-6">All products have sufficient stock levels.</p>
            )}
          </div>
        </div>
      </div>

      {/* Latest Orders & Best Sellers Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Latest Orders */}
        <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b border-gray-50 pb-3">
            <h3 className="font-bold text-sm text-accent-charcoal flex items-center gap-2">
              <ClipboardList size={16} className="text-primary-700" />
              Latest Orders
            </h3>
            <Link to="/admin/orders" className="text-xs font-semibold text-primary-700 flex items-center gap-1">
              View All <ArrowRight size={14} />
            </Link>
          </div>
          {stats?.recentOrders?.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="text-gray-400 uppercase font-bold tracking-wider border-b border-gray-50">
                    <th className="pb-2">Order Ref</th>
                    <th className="pb-2">Customer</th>
                    <th className="pb-2">Grand Total</th>
                    <th className="pb-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {stats.recentOrders.map((o) => (
                    <tr key={o._id}>
                      <td className="py-2.5 font-bold text-accent-charcoal">
                        #{o._id.toString().slice(-8).toUpperCase()}
                      </td>
                      <td className="py-2.5 font-medium text-gray-500">
                        {o.shippingAddress?.name || o.user?.name || "Customer"}
                      </td>
                      <td className="py-2.5 font-black text-accent-charcoal">
                        {formatPrice(o.totalAmount)}
                      </td>
                      <td className="py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wide border ${
                            o.status === "Delivered"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                              : o.status === "Pending"
                              ? "bg-yellow-50 text-yellow-700 border-yellow-100"
                              : "bg-primary-50 text-primary-700 border-primary-100"
                          }`}
                        >
                          {o.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-gray-400 text-xs text-center py-6">No order logs yet.</p>
          )}
        </div>

        {/* Best Selling Products */}
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
          <h3 className="font-bold text-sm text-accent-charcoal flex items-center gap-2 border-b border-gray-50 pb-3">
            <Package size={16} className="text-primary-700" />
            Best Sellers
          </h3>
          <div className="space-y-3.5">
            {stats?.bestSellingProducts?.length > 0 ? (
              stats.bestSellingProducts.map((p, idx) => (
                <div key={idx} className="flex items-center justify-between border-b border-gray-50 pb-2.5 last:border-0 last:pb-0">
                  <div className="min-w-0">
                    <h5 className="font-bold text-xs text-accent-charcoal truncate">{p.name}</h5>
                    <span className="text-[10px] text-gray-400 font-medium">Sold: {p.totalQty} units</span>
                  </div>
                  <span className="font-bold text-xs text-accent-charcoal">
                    {formatPrice(p.totalSales)}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-gray-400 text-xs text-center py-6 font-medium">No sales recorded yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Recent Inquiries */}
      <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
        <div className="flex justify-between items-center border-b border-gray-50 pb-3">
          <h3 className="font-bold text-sm text-accent-charcoal flex items-center gap-2">
            <ClipboardList size={16} className="text-primary-700" />
            Recent Inquiries
          </h3>
          <Link to="/admin/inquiries" className="text-xs font-semibold text-primary-700 flex items-center gap-1">
            View All <ArrowRight size={14} />
          </Link>
        </div>
        {stats?.recentInquiries?.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="text-gray-400 uppercase font-bold tracking-wider border-b border-gray-50">
                  <th className="pb-2">Customer</th>
                  <th className="pb-2">Product / Subject</th>
                  <th className="pb-2">Phone</th>
                  <th className="pb-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {stats.recentInquiries.map((inq) => (
                  <tr key={inq._id || inq.id}>
                    <td className="py-2.5 font-bold text-accent-charcoal">{inq.name}</td>
                    <td className="py-2.5 text-gray-500">{inq.product}</td>
                    <td className="py-2.5 text-gray-500">{inq.phone}</td>
                    <td className="py-2.5">
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wide border bg-primary-50 text-primary-700 border-primary-100">
                        {inq.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-gray-400 text-xs text-center py-6">No customer inquiries yet.</p>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
