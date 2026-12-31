import React, { Suspense, lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Loader from "../components/Loader";
import AdminLayout from "../components/admin/AdminLayout";
import { isAdminUser } from "../utils/isAdminUser";

// Route-level code splitting for faster initial load
const Home = lazy(() => import("../pages/Home"));
const Products = lazy(() => import("../pages/Products"));
const ProductDetails = lazy(() => import("../pages/ProductDetails"));
const Checkout = lazy(() => import("../pages/Checkout"));
const OrderSuccess = lazy(() => import("../pages/OrderSuccess"));
const About = lazy(() => import("../pages/About"));
const Gallery = lazy(() => import("../pages/Gallery"));
const Contact = lazy(() => import("../pages/Contact"));
const RequestQuote = lazy(() => import("../pages/RequestQuote"));
const PaymentHistory = lazy(() => import("../pages/PaymentHistory"));
const NotFound = lazy(() => import("../pages/NotFound"));

const Login = lazy(() => import("../admin/Login"));
const Dashboard = lazy(() => import("../admin/Dashboard"));
const AdminProducts = lazy(() => import("../admin/Products"));
const AdminCategories = lazy(() => import("../admin/Categories"));
const OrderManagement = lazy(() => import("../admin/OrderManagement"));
const AdminOffers = lazy(() => import("../admin/Offers"));
const AdminCustomers = lazy(() => import("../admin/Customers"));
const AdminInquiries = lazy(() => import("../admin/Inquiries"));
const AdminQuotes = lazy(() => import("../admin/Quotes"));

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) return <Loader fullPage />;
  if (!user) return <Navigate to="/admin/login" replace />;

  return children;
};

const AdminRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) return <Loader fullPage />;
  if (!user) return <Navigate to="/admin/login" replace />;
  if (!isAdminUser(user)) return <Navigate to="/" replace />;

  return children;
};

const AppRoutes = () => {
  return (
    <Suspense fallback={<Loader fullPage />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/products" element={<Products />} />
        <Route path="/products/:id" element={<ProductDetails />} />
        <Route path="/about" element={<About />} />
        <Route path="/gallery" element={<Gallery />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/request-quote" element={<RequestQuote />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route
          path="/order-success/:orderId"
          element={
            <ProtectedRoute>
              <OrderSuccess />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoute>
              <PaymentHistory />
            </ProtectedRoute>
          }
        />

        <Route path="/admin/login" element={<Login />} />

        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="orders" element={<OrderManagement />} />
          <Route path="offers" element={<AdminOffers />} />
          <Route path="customers" element={<AdminCustomers />} />
          <Route path="inquiries" element={<AdminInquiries />} />
          <Route path="quotes" element={<AdminQuotes />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
};

export default AppRoutes;
