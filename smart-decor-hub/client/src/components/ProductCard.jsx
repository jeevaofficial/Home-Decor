import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUpRight, ShoppingBag, Ruler } from "lucide-react";
import { formatPrice } from "../utils/formatPrice";
import { useCart } from "../context/CartContext";

const ProductCard = ({ product }) => {
  const { addToCart } = useCart();
  const navigate = useNavigate();

  const isQuoteOnly = Number(product.price) <= 0;
  const hasDiscount = !isQuoteOnly && product.discount > 0;
  const salePrice = hasDiscount
    ? product.price * (1 - product.discount / 100)
    : product.price;
  const inStock = product.stock > 0;
  const canBookOnline = !isQuoteOnly && inStock;
  const isSample =
    (product.sku || "").toUpperCase().startsWith("SAMPLE-") ||
    String(product.specifications?.["Entry Type"] || "")
      .toLowerCase()
      .includes("sample");

  const handleBookNow = async (e) => {
    e.preventDefault();
    if (!canBookOnline) {
      navigate(`/products/${product._id}#quote`);
      return;
    }
    await addToCart(product, 1);
    navigate("/checkout");
  };

  return (
    <div className="group relative bg-white rounded-2xl overflow-hidden border border-gray-100 hover:border-primary-200 shadow-sm hover:shadow-xl transition-all duration-500 flex flex-col h-full hover:-translate-y-1">
      <Link
        to={`/products/${product._id}`}
        className="relative aspect-[4/3] w-full overflow-hidden bg-gray-50 block"
      >
        {product.image ? (
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover group-hover:scale-110 transition-transform duration-700"
          />
        ) : (
          <div className="flex items-center justify-center h-full w-full bg-primary-50 text-primary-400 text-sm font-semibold uppercase">
            No Image
          </div>
        )}

        <div className="absolute top-3 left-3 flex flex-col gap-1.5 items-start">
          <span
            className={`text-[9px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-full border ${
              isQuoteOnly
                ? "bg-amber-50 text-amber-800 border-amber-200"
                : inStock
                ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                : "bg-red-50 text-red-700 border-red-100"
            }`}
          >
            {isQuoteOnly
              ? "Custom Quote"
              : inStock
              ? "Available"
              : "Out of Stock"}
          </span>
          {hasDiscount && (
            <span className="bg-primary-600 text-white text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shadow-sm">
              {product.discount}% OFF
            </span>
          )}
          {isSample && (
            <span className="bg-white/90 text-gray-600 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border border-gray-200 shadow-sm">
              Sample
            </span>
          )}
        </div>

        <div className="absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
          <span className="bg-white p-2 rounded-full shadow-md inline-flex group-hover:bg-primary-700 group-hover:text-white transition-colors">
            <ArrowUpRight size={18} />
          </span>
        </div>
      </Link>

      <div className="p-5 flex-grow flex flex-col justify-between">
        <div>
          <div className="flex justify-between items-baseline mb-1">
            <span className="text-[11px] font-bold text-primary-700 uppercase tracking-widest">
              {product.category}
            </span>
            <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">
              {product.brand || "BEST HOME DECORS"}
            </span>
          </div>
          <h3 className="font-bold text-lg text-accent-charcoal mb-2 leading-snug group-hover:text-primary-700 transition-colors">
            <Link to={`/products/${product._id}`}>{product.name}</Link>
          </h3>
          <p className="text-gray-500 text-sm leading-relaxed line-clamp-2">
            {product.description}
          </p>
        </div>

        <div>
          <hr className="border-gray-100 my-4" />
          <div className="flex items-end justify-between gap-2 mb-3">
            <div>
              {isQuoteOnly ? (
                <>
                  <span className="text-[11px] text-gray-400">Made to measure</span>
                  <span className="text-base font-bold text-primary-700 block">
                    Price on Request
                  </span>
                </>
              ) : (
                <>
                  <span className="text-[11px] text-gray-400">Starting from</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-bold text-accent-charcoal block">
                      {formatPrice(salePrice)}
                    </span>
                    {hasDiscount && (
                      <span className="text-xs text-gray-400 line-through">
                        {formatPrice(product.price)}
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Link
              to={`/products/${product._id}`}
              className="text-center text-[11px] font-bold uppercase tracking-wider text-primary-700 hover:bg-primary-50 border border-primary-200 px-3 py-2 rounded-full transition-all"
            >
              View Details
            </Link>
            <button
              type="button"
              onClick={handleBookNow}
              className={`inline-flex items-center justify-center gap-1 text-[11px] font-bold uppercase tracking-wider text-white px-3 py-2 rounded-full transition-all ${
                canBookOnline
                  ? "bg-primary-700 hover:bg-primary-800"
                  : "bg-accent-charcoal hover:bg-gray-800"
              }`}
            >
              {canBookOnline ? (
                <>
                  <ShoppingBag size={12} />
                  Book Now
                </>
              ) : (
                <>
                  <Ruler size={12} />
                  Request Quote
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
