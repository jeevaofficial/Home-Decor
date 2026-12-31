import React, { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import productService from "../services/productService";
import Loader from "../components/Loader";
import { ArrowLeft, Send, CheckCircle2, ShieldCheck, Phone, Check, ShoppingBag, ChevronLeft, ChevronRight, Minus, Plus, Ruler } from "lucide-react";
import SEO from "../components/SEO";
import { formatPrice } from "../utils/formatPrice";
import { BUSINESS } from "../constants/business";
import { useCart } from "../context/CartContext";

const ProductDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("quote");
  const { addToCart } = useCart();
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    message: "",
    width: "",
    height: "",
    notes: "",
    amount: "",
  });
  const [formSuccess, setFormSuccess] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const data = await productService.getProductById(id);
        setProduct(data);
        document.title = `${data.name} | ${BUSINESS.name}`;
      } catch (error) {
        console.error("Error fetching product:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchProduct();
  }, [id]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");
    setFormSuccess(false);

    try {
      if (activeTab === "inquiry") {
        await productService.createInquiry({
          name: formData.name,
          phone: formData.phone,
          email: formData.email,
          product: product.name,
          message: formData.message,
        });
      } else {
        await productService.createQuote({
          customerName: formData.name,
          phone: formData.phone,
          email: formData.email,
          product: product.name,
          width: formData.width,
          height: formData.height,
          notes: formData.notes,
          amount: formData.amount ? Number(formData.amount) : 0,
        });
      }
      setFormSuccess(true);
      setFormData({ name: "", phone: "", email: "", message: "", width: "", height: "", notes: "", amount: "" });
    } catch (error) {
      setFormError(
        error.response?.data?.errors?.[0] ||
          error.response?.data?.message ||
          "Something went wrong. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Loader fullPage />;

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-24 text-center">
        <h2 className="font-bold text-2xl text-accent-charcoal mb-4">Product Not Found</h2>
        <p className="text-gray-500 mb-8">This product may have been removed or is unavailable.</p>
        <Link to="/products" className="btn-primary">
          Back to Products
        </Link>
      </div>
    );
  }

  // Calculate pricing
  const isQuoteOnly = Number(product.price) <= 0;
  const hasDiscount = !isQuoteOnly && product.discount > 0;
  const salePrice = hasDiscount ? product.price * (1 - product.discount / 100) : product.price;
  const canBookOnline = !isQuoteOnly && product.stock > 0;
  const isSample =
    (product.sku || "").toUpperCase().startsWith("SAMPLE-") ||
    String(product.specifications?.["Entry Type"] || "")
      .toLowerCase()
      .includes("sample");

  // Retrieve images list
  const imagesList = product.images && product.images.length > 0 ? product.images : [product.image].filter(Boolean);

  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": product.name,
    "image": product.image || imagesList[0],
    "description": product.description || `Buy premium custom fitted ${product.name} in Hosur at BEST HOME DECORS.`,
    "sku": product.sku || product._id,
    "brand": {
      "@type": "Brand",
      "name": product.brand || "BEST HOME DECORS"
    },
    "offers": {
      "@type": "Offer",
      "url": window.location.href,
      "priceCurrency": "INR",
      "price": salePrice,
      "priceValidUntil": "2030-12-31",
      "itemCondition": "https://schema.org/NewCondition",
      "availability": product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      "seller": {
        "@type": "Organization",
        "name": BUSINESS.name
      }
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <SEO
        title={`${product.name} | ${BUSINESS.name}`}
        description={`${product.description?.slice(0, 150) || `Buy custom ${product.name} in Hosur.`} - SKU: ${product.sku || ""}. Showroom pricing.`}
        keywords={`${product.name}, home decor, custom fitting Hosur`}
        ogImage={product.image || imagesList[0]}
        schema={productSchema}
      />
      <Link
        to="/products"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-500 hover:text-primary-700"
      >
        <ArrowLeft size={16} />
        Back to Products
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
        {/* Left Side - Image Gallery */}
        <div className="space-y-4">
          <div className="rounded-2xl overflow-hidden bg-white border border-gray-100 shadow-md aspect-square relative">
            {imagesList.length > 0 ? (
              <img
                src={imagesList[activeImage]}
                alt={product.name}
                className="w-full h-full object-cover transition-all duration-300"
              />
            ) : (
              <div className="flex items-center justify-center h-full bg-primary-50 text-primary-400 font-bold uppercase">
                No Preview
              </div>
            )}
            {hasDiscount && (
              <span className="absolute top-4 left-4 bg-primary-600 text-white font-bold text-[10px] tracking-wide uppercase px-3 py-1 rounded-full shadow-sm">
                {product.discount}% OFF
              </span>
            )}
            {imagesList.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveImage((i) => (i - 1 + imagesList.length) % imagesList.length)
                  }
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white p-2 rounded-full shadow-md text-accent-charcoal"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveImage((i) => (i + 1) % imagesList.length)
                  }
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white p-2 rounded-full shadow-md text-accent-charcoal"
                >
                  <ChevronRight size={18} />
                </button>
              </>
            )}
          </div>

          {/* Thumbnails grid */}
          {imagesList.length > 1 && (
            <div className="grid grid-cols-5 gap-2.5">
              {imagesList.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveImage(idx)}
                  className={`aspect-square rounded-xl overflow-hidden border transition-all ${
                    activeImage === idx
                      ? "border-primary-600 ring-2 ring-primary-600/10 scale-95"
                      : "border-gray-100 hover:border-gray-300"
                  }`}
                >
                  <img src={img} alt={`Thumbnail ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          <div className="bg-primary-50 p-5 rounded-2xl border border-primary-100 flex items-start gap-3 mt-4">
            <ShieldCheck className="text-primary-700 mt-0.5 flex-shrink-0" size={20} />
            <div>
              <h4 className="font-bold text-sm text-primary-800">Quality Guarantee</h4>
              <p className="text-primary-700 text-xs leading-relaxed mt-1">
                Custom tailored with precision, premium fabrics, and certified sturdy mosquito net meshes. Includes professional installation.
              </p>
            </div>
          </div>
        </div>

        {/* Right Side - Info & Inquiry Forms */}
        <div className="space-y-6">
          <div className="space-y-3">
            <span className="text-xs font-bold uppercase tracking-widest text-primary-700 bg-primary-50 px-3 py-1 rounded-full border border-primary-100/50 inline-block">
              {product.category}
            </span>
            <h1 className="font-bold text-3xl sm:text-4xl text-accent-charcoal leading-tight">
              {product.name}
            </h1>
            <div className="flex items-center gap-3 text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              <span>Brand: {product.brand || "BEST HOME DECORS"}</span>
              <span>•</span>
              <span>SKU: {product.sku || "N/A"}</span>
            </div>

            {/* Pricing Section */}
            <div className="flex items-baseline gap-3 pt-2">
              {isQuoteOnly ? (
                <div className="space-y-1">
                  <span className="text-2xl sm:text-3xl font-extrabold text-primary-700 block">
                    Price on Request
                  </span>
                  <span className="text-xs text-gray-500 block">
                    Custom-sized product — submit your measurements for a confirmed quote before online payment.
                  </span>
                </div>
              ) : (
                <>
                  <span className="text-3xl font-extrabold text-accent-charcoal">
                    {formatPrice(salePrice)}
                  </span>
                  {hasDiscount && (
                    <span className="text-sm font-semibold text-gray-400 line-through">
                      {formatPrice(product.price)}
                    </span>
                  )}
                </>
              )}
            </div>
            
            <p className="text-sm">
              Availability:{" "}
              <span
                className={
                  isQuoteOnly
                    ? "text-amber-700 font-semibold"
                    : product.stock > 0
                    ? "text-emerald-600 font-semibold"
                    : "text-red-500 font-semibold"
                }
              >
                {isQuoteOnly
                  ? "Made to Measure (Request Quote)"
                  : product.stock > 0
                  ? `In Stock (${product.stock})`
                  : "Out of Stock"}
              </span>
              {isSample && (
                <span className="ml-2 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200">
                  Sample Entry
                </span>
              )}
            </p>
            
            <hr className="border-gray-200 my-4" />
            
            {/* Description */}
            <p className="text-gray-600 leading-relaxed text-sm">{product.description}</p>
            
            {/* Key Features */}
            {product.features && product.features.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <h4 className="font-bold text-sm text-accent-charcoal">Key Features</h4>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {product.features.map((feat, idx) => (
                    <li key={idx} className="flex items-center gap-2 text-xs text-gray-600 font-medium">
                      <span className="w-5 h-5 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
                        <Check size={12} />
                      </span>
                      {feat}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Specifications Table */}
            {product.specifications && Object.keys(product.specifications).length > 0 && (
              <div className="space-y-2.5 pt-4">
                <h4 className="font-bold text-sm text-accent-charcoal">Specifications</h4>
                <div className="border border-gray-100 rounded-2xl overflow-hidden shadow-sm bg-white">
                  <table className="w-full text-left text-xs border-collapse">
                    <tbody>
                      {Object.entries(product.specifications).map(([key, val], idx) => (
                        <tr key={idx} className={idx % 2 === 0 ? "bg-gray-50 bg-opacity-40" : "bg-white"}>
                          <td className="p-3 font-semibold text-gray-500 w-1/3 border-b border-gray-100">{key}</td>
                          <td className="p-3 font-medium text-accent-charcoal border-b border-gray-100">{val}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Quantity Selector & Actions */}
            <div className="space-y-3 pt-4">
              {canBookOnline && (
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Quantity
                  </span>
                  <div className="inline-flex items-center border border-gray-200 rounded-xl bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      disabled={quantity <= 1}
                      className="p-2 hover:bg-gray-50 text-gray-600 disabled:opacity-40"
                      aria-label="Decrease quantity"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="px-4 text-sm font-bold text-accent-charcoal">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((q) =>
                          product.stock > 0 ? Math.min(product.stock, q + 1) : q
                        )
                      }
                      disabled={product.stock <= 0 || quantity >= product.stock}
                      className="p-2 hover:bg-gray-50 text-gray-600 disabled:opacity-40"
                      aria-label="Increase quantity"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                {canBookOnline ? (
                  <>
                    <button
                      type="button"
                      onClick={() => addToCart(product, quantity)}
                      className="inline-flex items-center gap-1.5 bg-primary-600 hover:bg-primary-700 text-white py-2.5 px-5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm hover:shadow-md"
                    >
                      <ShoppingBag size={14} />
                      Add to Cart
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await addToCart(product, quantity);
                        navigate("/checkout");
                      }}
                      className="inline-flex items-center gap-1.5 bg-accent-charcoal hover:bg-gray-800 text-white py-2.5 px-5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm"
                    >
                      Buy Now
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("quote");
                      document.getElementById("product-booking-form")?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="inline-flex items-center gap-1.5 bg-primary-700 hover:bg-primary-800 text-white py-2.5 px-5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm"
                  >
                    <Ruler size={14} />
                    Request Custom Quote
                  </button>
                )}
                <a
                  href={`tel:${BUSINESS.phones[0].replace(/\s/g, "")}`}
                  className="inline-flex items-center gap-1.5 bg-primary-50 hover:bg-primary-100 text-primary-700 border border-primary-200/50 py-2.5 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  <Phone size={14} />
                  Call for Best Price
                </a>
                <a
                  href={`https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(
                    `Hi BEST HOME DECORS, I am interested in the product "${product.name}" (SKU: ${product.sku || "N/A"}, Price: ${formatPrice(salePrice)}) listed on your website. Please share more details.\nLink: ${window.location.href}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/50 py-2.5 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  <svg className="w-4 h-4 fill-current text-emerald-600" viewBox="0 0 24 24">
                    <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.513 2.262 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.455L0 24zm6.835-3.322c1.611.956 3.125 1.485 4.82 1.487 5.485 0 9.948-4.461 9.951-9.947.002-2.656-1.026-5.153-2.897-7.027C16.096 3.317 13.6 2.29 10.945 2.29c-5.492 0-9.954 4.463-9.957 9.95 0 1.74.475 3.442 1.385 4.96L1.373 21.6l4.57-1.196c1.53.834 3.052 1.274 4.949 1.274zm11.015-7.79c-.3-.15-1.771-.875-2.046-.975-.275-.1-.475-.15-.675.15-.2.3-.775.975-.95 1.175-.175.2-.35.225-.65.075-.3-.15-1.265-.467-2.41-1.485-.89-.795-1.49-1.77-1.665-2.07-.175-.3-.019-.462.13-.61.135-.133.3-.35.45-.525.15-.175.2-.3.3-.5.1-.2.05-.375-.025-.525-.075-.15-.675-1.625-.925-2.225-.244-.589-.491-.51-.675-.52-.175-.01-.375-.01-.575-.01-.2 0-.525.075-.8 1.05-.275.975-1.05 1.05-1.125 1.15-.075.1-.15.225-.05.375.1.15.525.862 1.1 1.385.738.66 1.36 1.05 2.115 1.36.755.31 1.442.27 1.99.19.613-.09 1.771-.725 2.021-1.425.25-.7.25-1.3.175-1.425-.075-.1-.275-.2-.575-.35z" />
                  </svg>
                  Inquire on WhatsApp
                </a>
              </div>
            </div>
          </div>

          {/* Form Tabs Component */}
          <div id="product-booking-form" className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-5">
            <div className="flex border-b border-gray-100">
              {["inquiry", "quote"].map((tab) => (
                <button
                  key={tab}
                  onClick={() => {
                    setActiveTab(tab);
                    setFormSuccess(false);
                    setFormError("");
                  }}
                  className={`flex-1 text-center font-semibold text-sm pb-3 border-b-2 transition-all cursor-pointer ${
                    activeTab === tab
                      ? "border-primary-700 text-primary-700"
                      : "border-transparent text-gray-400 hover:text-gray-600"
                  }`}
                >
                  {tab === "inquiry" ? "Send Inquiry" : "Request Custom Quote"}
                </button>
              ))}
            </div>

            {formSuccess ? (
              <div className="text-center py-8 space-y-3 animate-fade-in">
                <CheckCircle2 size={40} className="text-emerald-500 mx-auto" />
                <h4 className="font-bold text-lg">Request Received!</h4>
                <p className="text-gray-500 text-sm">We'll contact you within 24 hours.</p>
                <button
                  onClick={() => setFormSuccess(false)}
                  className="btn-primary text-sm py-2 px-5 cursor-pointer"
                >
                  Send Another
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {formError && (
                  <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded-xl">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold uppercase text-gray-400">Name *</label>
                    <input
                      type="text"
                      name="name"
                      required
                      value={formData.name}
                      onChange={handleChange}
                      className="w-full bg-accent-gray border border-gray-100 rounded-xl px-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold uppercase text-gray-400">Phone *</label>
                    <input
                      type="tel"
                      name="phone"
                      required
                      value={formData.phone}
                      onChange={handleChange}
                      className="w-full bg-accent-gray border border-gray-100 rounded-xl px-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none"
                    />
                  </div>
                </div>

                {activeTab === "inquiry" ? (
                  <>
                    <div className="space-y-1">
                      <label className="text-xs font-bold uppercase text-gray-400">Email</label>
                      <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        className="w-full bg-accent-gray border border-gray-100 rounded-xl px-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold uppercase text-gray-400">Message *</label>
                      <textarea
                        name="message"
                        required
                        rows="3"
                        value={formData.message}
                        onChange={handleChange}
                        placeholder={`Ask about ${product.name}...`}
                        className="w-full bg-accent-gray border border-gray-100 rounded-xl px-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none resize-none"
                      />
                    </div>
                  </>
                ) : (
                  <div className="space-y-3">
                    <div className="bg-amber-50/70 border border-amber-100 rounded-xl p-3 text-xs text-amber-900 flex items-start gap-2">
                      <Ruler size={15} className="mt-0.5 flex-shrink-0 text-amber-700" />
                      <span>
                        Custom-fit quote: enter your window/door measurements. Final price will be confirmed by our admin before payment.
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-bold uppercase text-gray-400">Width (ft/in) *</label>
                        <input
                          type="text"
                          name="width"
                          required
                          placeholder="e.g. 4 ft"
                          value={formData.width}
                          onChange={handleChange}
                          className="w-full bg-accent-gray border border-gray-100 rounded-xl px-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold uppercase text-gray-400">Height (ft/in) *</label>
                        <input
                          type="text"
                          name="height"
                          required
                          placeholder="e.g. 7 ft"
                          value={formData.height}
                          onChange={handleChange}
                          className="w-full bg-accent-gray border border-gray-100 rounded-xl px-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold uppercase text-gray-400">Email (Optional)</label>
                      <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        className="w-full bg-accent-gray border border-gray-100 rounded-xl px-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold uppercase text-gray-400">Additional Requirements</label>
                      <textarea
                        name="notes"
                        rows="2"
                        value={formData.notes}
                        onChange={handleChange}
                        placeholder="Fabric colour, mounting preference, room count..."
                        className="w-full bg-accent-gray border border-gray-100 rounded-xl px-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none resize-none"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full btn-primary flex items-center justify-center gap-2 disabled:opacity-70 cursor-pointer"
                >
                  <Send size={14} />
                  {submitting ? "Submitting..." : activeTab === "inquiry" ? "Send Inquiry" : "Request Custom Quote"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductDetails;
