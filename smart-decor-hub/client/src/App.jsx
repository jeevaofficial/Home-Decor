import React from "react";
import { BrowserRouter, useLocation } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import WhatsAppButton from "./components/WhatsAppButton";
import CallNowButton from "./components/CallNowButton";
import CartDrawer from "./components/CartDrawer";
import AppRoutes from "./routes/AppRoutes";

const AppLayout = () => {
  const location = useLocation();
  const isAdminArea = location.pathname.startsWith("/admin");

  return (
    <div className="flex flex-col min-h-screen bg-white">
      {!isAdminArea && <Navbar />}

      <main className="flex-grow">
        <AppRoutes />
      </main>

      {!isAdminArea && (
        <>
          <Footer />
          <WhatsAppButton />
          <CallNowButton />
        </>
      )}

      {/* Global Shopping Cart Panel */}
      <CartDrawer />
    </div>
  );
};

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <AppLayout />
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
