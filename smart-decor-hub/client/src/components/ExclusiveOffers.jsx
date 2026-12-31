import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import API from "../services/api";
import { Tag, Calendar, ArrowRight } from "lucide-react";

const getShopNowLink = (offer) => {
  if (offer.products && offer.products.length === 1) {
    return `/products/${offer.products[0]._id || offer.products[0].id}`;
  }
  if (offer.categories && offer.categories.length === 1) {
    return `/products?category=${encodeURIComponent(offer.categories[0].name)}`;
  }
  return "/products";
};

const formatOfferBadge = (offer) =>
  offer.discountType === "PERCENTAGE"
    ? `${offer.discountValue}% OFF`
    : `Rs. ${Number(offer.discountValue).toLocaleString("en-IN")} OFF`;

const ExclusiveOffers = () => {
  const [offers, setOffers] = useState([]);

  useEffect(() => {
    let active = true;
    API.get("/offers/active?homepage=true")
      .then((res) => {
        if (active && Array.isArray(res.data)) setOffers(res.data);
      })
      .catch(() => {
        if (active) setOffers([]);
      });
    return () => {
      active = false;
    };
  }, []);

  // If no active homepage offers exist, hide the section completely (no fake discounts)
  if (offers.length === 0) return null;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div className="space-y-2">
          <span className="section-heading inline-flex items-center gap-1.5">
            <Tag size={14} /> Limited Time
          </span>
          <h2 className="font-bold text-3xl text-accent-charcoal">
            Exclusive Offers
          </h2>
        </div>
        <Link
          to="/products"
          className="flex items-center gap-1 text-sm font-semibold text-primary-700 hover:gap-2 transition-all"
        >
          View Eligible Products <ArrowRight size={16} />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {offers.map((offer) => (
          <div
            key={offer._id}
            className="group bg-white rounded-3xl overflow-hidden border border-gray-100 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col"
          >
            <div className="relative aspect-[16/9] bg-gradient-to-br from-primary-700 to-accent-charcoal overflow-hidden">
              {offer.bannerImage ? (
                <img
                  src={offer.bannerImage}
                  alt={offer.title}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-white/90 font-extrabold text-2xl tracking-tight px-4 text-center">
                  {formatOfferBadge(offer)}
                </div>
              )}
              <span className="absolute top-3 left-3 bg-primary-600 text-white text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full shadow-md">
                {formatOfferBadge(offer)}
              </span>
            </div>

            <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <h3 className="font-bold text-lg text-accent-charcoal">
                  {offer.title}
                </h3>
                {offer.description && (
                  <p className="text-sm text-gray-600 line-clamp-2">
                    {offer.description}
                  </p>
                )}
                {offer.minOrderAmount > 0 && (
                  <p className="text-[11px] font-semibold text-gray-500">
                    Min. order: Rs. {Number(offer.minOrderAmount).toLocaleString("en-IN")}
                    {offer.maxDiscountAmount > 0
                      ? ` • Max discount: Rs. ${Number(offer.maxDiscountAmount).toLocaleString("en-IN")}`
                      : ""}
                  </p>
                )}
              </div>

              <div className="space-y-3 pt-2 border-t border-gray-100">
                <div className="flex items-center gap-1.5 text-[11px] text-gray-500 font-medium">
                  <Calendar size={13} className="text-primary-700" />
                  Valid until{" "}
                  {new Date(offer.endDate).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </div>
                <Link
                  to={getShopNowLink(offer)}
                  className="w-full btn-primary text-xs py-2.5 px-5 inline-flex items-center justify-center gap-1.5"
                >
                  Shop Now <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default ExclusiveOffers;
