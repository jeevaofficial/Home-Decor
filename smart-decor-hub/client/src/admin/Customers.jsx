import React, { useEffect, useState } from "react";
import API from "../services/api";
import Loader from "../components/Loader";
import { formatPrice } from "../utils/formatPrice";
import { Search, Users, ShoppingBag, ChevronDown, ChevronUp } from "lucide-react";

const Customers = () => {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    document.title = "Customer Management | Admin";
    API.get("/dashboard/customers")
      .then((res) => setCustomers(res.data || []))
      .catch(() => setError("Failed to fetch customers. Verify server connection."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader fullPage />;

  const query = search.trim().toLowerCase();
  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(query) ||
      c.email.toLowerCase().includes(query)
  );

  return (
    <div className="p-4 sm:p-8 space-y-6 font-sans">
      <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="font-bold text-2xl text-accent-charcoal flex items-center gap-2">
            <Users size={22} className="text-primary-700" />
            Customers
          </h1>
          <p className="text-gray-500 text-xs mt-1">
            Registered customer accounts and their order history.
          </p>
        </div>
        <span className="bg-primary-50 text-primary-700 border border-primary-100 px-3.5 py-1.5 rounded-full text-xs font-bold">
          {customers.length} Total
        </span>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-4 rounded-2xl">
          {error}
        </div>
      )}

      <div className="bg-white p-4 border border-gray-100 rounded-2xl shadow-sm">
        <div className="relative">
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
            size={16}
          />
          <input
            type="text"
            placeholder="Search customers by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-gray-50 border border-gray-100 rounded-xl pl-10 pr-4 py-2.5 text-xs focus:outline-none focus:border-primary-500"
          />
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="space-y-3">
          {filtered.map((customer) => {
            const id = customer._id || customer.id;
            const isExpanded = expandedId === id;

            return (
              <div
                key={id}
                className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : id)}
                  className="w-full p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left hover:bg-gray-50/60 transition-colors"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-bold text-sm text-accent-charcoal truncate">
                      {customer.name}
                    </div>
                    <div className="text-xs text-gray-500 truncate">
                      {customer.email}
                    </div>
                    <div className="text-[10px] text-gray-400">
                      Joined:{" "}
                      {new Date(customer.createdAt).toLocaleDateString("en-IN")}
                    </div>
                  </div>

                  <div className="flex items-center gap-6 text-xs">
                    <div className="text-right">
                      <div className="text-[10px] uppercase font-bold text-gray-400">
                        Orders
                      </div>
                      <div className="font-black text-accent-charcoal">
                        {customer.orderCount}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] uppercase font-bold text-gray-400">
                        Total Spent
                      </div>
                      <div className="font-black text-primary-700">
                        {formatPrice(customer.totalSpent)}
                      </div>
                    </div>
                    {isExpanded ? (
                      <ChevronUp size={18} className="text-gray-400" />
                    ) : (
                      <ChevronDown size={18} className="text-gray-400" />
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-gray-100 bg-gray-50/40 p-5">
                    {customer.orders && customer.orders.length > 0 ? (
                      <div className="space-y-2">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5 mb-2">
                          <ShoppingBag size={12} /> Order History
                        </div>
                        {customer.orders.map((order) => (
                          <div
                            key={order._id || order.id}
                            className="flex flex-wrap items-center justify-between gap-2 bg-white border border-gray-100 rounded-xl px-4 py-2.5 text-xs"
                          >
                            <span className="font-bold text-accent-charcoal">
                              #{(order._id || order.id).toString().slice(-8).toUpperCase()}
                            </span>
                            <span className="text-gray-500">
                              {new Date(order.createdAt).toLocaleDateString("en-IN")}
                            </span>
                            <span className="font-bold text-accent-charcoal">
                              {formatPrice(order.totalAmount)}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase bg-primary-50 text-primary-700 border border-primary-100">
                              {order.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-gray-400">
                        This customer has not placed any orders yet.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-gray-100 rounded-3xl p-12 text-center space-y-2">
          <Users size={36} className="text-gray-300 mx-auto" />
          <p className="font-bold text-accent-charcoal">No Customers Found</p>
          <p className="text-xs text-gray-400">
            Registered customers will appear here once accounts are created.
          </p>
        </div>
      )}
    </div>
  );
};

export default Customers;
